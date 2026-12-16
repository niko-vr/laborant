import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../ui/Icon';

/**
 * Свободный публичный Jitsi Meet без входа и платного SDK.
 * meet.jit.si с 2023 требует вход модератора, поэтому по умолчанию — fairmeeting.net.
 * Другой сервер можно задать переменной сборки VITE_JITSI_DOMAIN.
 */
export const JITSI_DOMAIN =
  (import.meta.env.VITE_JITSI_DOMAIN as string | undefined)?.trim() || 'fairmeeting.net';

const JITSI_SCRIPT_TIMEOUT_MS = 12_000;

type Auth = { role: 'student'; token: string } | { role: 'teacher'; code: string; teacherToken: string };
type PeerInfo = { peerId: string; name: string; role: 'student' | 'teacher' };
type IncomingSignal = { id: number; from: string; kind: 'offer' | 'answer' | 'ice' | 'bye'; payload: string };
type Remote = { peerId: string; name: string; role: string; stream: MediaStream | null; state: string };

type Props = { code: string; selfName: string; auth: Auth; onClose: () => void };
type WebRtcProps = Props & { fallbackNote?: string };

type JitsiApi = {
  dispose: () => void;
  executeCommand?: (command: string, ...args: unknown[]) => void;
  addListener?: (event: string, listener: (...args: unknown[]) => void) => void;
  getIFrame?: () => HTMLIFrameElement | null;
};
type JitsiCtor = new (domain: string, options: Record<string, unknown>) => JitsiApi;

declare global {
  interface Window {
    JitsiMeetExternalAPI?: JitsiCtor;
  }
}

const jitsiLoaders = new Map<string, Promise<JitsiCtor>>();

/** Загружает external_api.js один раз на домен. */
export function loadJitsiApi(domain = JITSI_DOMAIN): Promise<JitsiCtor> {
  if (typeof window !== 'undefined' && window.JitsiMeetExternalAPI) return Promise.resolve(window.JitsiMeetExternalAPI);
  const cached = jitsiLoaders.get(domain);
  if (cached) return cached;
  const pending = new Promise<JitsiCtor>((resolve, reject) => {
    let done = false;
    const timer = window.setTimeout(() => {
      if (done) return;
      done = true;
      jitsiLoaders.delete(domain);
      reject(new Error('сервер Jitsi не ответил вовремя'));
    }, JITSI_SCRIPT_TIMEOUT_MS);
    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      if (window.JitsiMeetExternalAPI) resolve(window.JitsiMeetExternalAPI);
      else {
        jitsiLoaders.delete(domain);
        reject(new Error('Jitsi API не загрузился'));
      }
    };
    const fail = () => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      jitsiLoaders.delete(domain);
      reject(new Error('сервер Jitsi недоступен'));
    };
    const existing = document.querySelector<HTMLScriptElement>(`script[data-jitsi-domain="${domain}"]`);
    if (existing) {
      existing.addEventListener('load', finish, { once: true });
      existing.addEventListener('error', fail, { once: true });
      if (window.JitsiMeetExternalAPI) finish();
      return;
    }
    const script = document.createElement('script');
    script.src = `https://${domain}/external_api.js`;
    script.async = true;
    script.dataset.jitsiDomain = domain;
    script.addEventListener('load', finish, { once: true });
    script.addEventListener('error', fail, { once: true });
    document.head.appendChild(script);
  });
  pending.catch(() => jitsiLoaders.delete(domain));
  jitsiLoaders.set(domain, pending);
  return pending;
}

const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
const POLL_MS = 1500;

async function postVideo<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch('/api/video', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw Object.assign(new Error(data.error ?? `ошибка ${res.status}`), { status: res.status });
  return data;
}

function plainMediaError(error: unknown): string {
  const name = (error as { name?: string })?.name ?? '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return 'Браузер не дал доступ к камере и микрофону. Разреши доступ в адресной строке браузера и нажми «Попробовать снова». Можно войти без камеры и микрофона — тогда ты будешь видеть и слышать класс, а тебя не будет видно и слышно.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'На этом устройстве не найдены камера или микрофон. Можно войти без них — ты будешь видеть и слышать класс.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Камера или микрофон сейчас заняты другим приложением. Закрой его и нажми «Попробовать снова» или войди без камеры и микрофона.';
  }
  if (name === 'OverconstrainedError') {
    return 'Камера не подошла по настройкам. Нажми «Попробовать снова» или войди без камеры и микрофона.';
  }
  if (name === 'NotSupportedError') {
    return 'Этот браузер не умеет видеосвязь или страница открыта не по HTTPS. Открой сайт по https в современном браузере (Chrome, Safari, Edge, Firefox).';
  }
  return 'Не получилось включить камеру и микрофон. Нажми «Попробовать снова» или войди без камеры и микрофона.';
}

async function getLocalMedia(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw Object.assign(new Error('getUserMedia недоступен'), { name: 'NotSupportedError' });
  }
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
      audio: { echoCancellation: true, noiseSuppression: true },
    });
  } catch (error) {
    const name = (error as { name?: string })?.name ?? '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') throw error;
    // Камеры может не быть, а микрофон есть (или наоборот) — пробуем по очереди.
    try {
      return await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      /* пробуем только камеру */
    }
    try {
      return await navigator.mediaDevices.getUserMedia({ video: true });
    } catch {
      throw error;
    }
  }
}

function RemoteVideo({ stream, muted = false }: { stream: MediaStream | null; muted?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.srcObject = stream;
    if (stream) void el.play().catch(() => undefined);
  }, [stream]);
  if (!stream) return null;
  return <video ref={ref} className="video-feed" autoPlay playsInline muted={muted} />;
}

/** Запасной звонок класса: звук и видео идут напрямую между браузерами по WebRTC, сигналинг — через сервер класса. */
export function WebRtcCall({ code, selfName, auth, onClose, fallbackNote = '' }: WebRtcProps) {
  const [attempt, setAttempt] = useState(0);
  const [listenOnly, setListenOnly] = useState(false);
  const [status, setStatus] = useState<'starting' | 'live' | 'error'>('starting');
  const [error, setError] = useState('');
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remotes, setRemotes] = useState<Remote[]>([]);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [peerId, setPeerId] = useState('');
  const [roomNote, setRoomNote] = useState('');
  const localRef = useRef<MediaStream | null>(null);
  const selfVideoRef = useRef<HTMLVideoElement>(null);

  const authRef = useRef(auth);
  authRef.current = auth;
  const authBody = () =>
    authRef.current.role === 'student'
      ? { token: authRef.current.token }
      : { code: authRef.current.code, teacherToken: authRef.current.teacherToken };

  useEffect(() => {
    const el = selfVideoRef.current;
    if (!el) return;
    el.srcObject = localStream;
    if (localStream) void el.play().catch(() => undefined);
  }, [localStream]);

  useEffect(() => {
    let alive = true;
    let pollTimer = 0;
    let myPeerId = '';
    const pcs = new Map<string, RTCPeerConnection>();
    const streams = new Map<string, MediaStream>();
    const pendingIce = new Map<string, RTCIceCandidateInit[]>();
    const offered = new Set<string>();
    const names = new Map<string, PeerInfo>();

    const updateRemotes = () => {
      if (!alive) return;
      const list: Remote[] = [...names.values()]
        .filter((p) => p.peerId !== myPeerId)
        .map((p) => {
          const pc = pcs.get(p.peerId);
          const state = pc ? pc.connectionState : 'new';
          return { ...p, stream: streams.get(p.peerId) ?? null, state };
        });
      setRemotes(list);
    };

    const sendSignal = async (to: string, kind: IncomingSignal['kind'], payload: unknown) => {
      try {
        await postVideo({ action: 'signal', peerId: myPeerId, to, kind, payload, ...authBody() });
      } catch {
        /* собеседник мог уже выйти — не ломаем звонок */
      }
    };

    const flushIce = async (id: string, pc: RTCPeerConnection) => {
      const queue = pendingIce.get(id);
      if (!queue || !pc.remoteDescription) return;
      pendingIce.delete(id);
      for (const c of queue) await pc.addIceCandidate(c).catch(() => undefined);
    };

    const ensurePc = (remoteId: string, remoteName: string, role: string): RTCPeerConnection => {
      if (!names.has(remoteId)) names.set(remoteId, { peerId: remoteId, name: remoteName, role: role === 'teacher' ? 'teacher' : 'student' });
      const existing = pcs.get(remoteId);
      if (existing) return existing;
      const pc = new RTCPeerConnection({ iceServers: ICE });
      pcs.set(remoteId, pc);
      const local = localRef.current;
      if (local && local.getTracks().length > 0) {
        for (const track of local.getTracks()) pc.addTrack(track, local);
      } else {
        pc.addTransceiver('audio', { direction: 'recvonly' });
        pc.addTransceiver('video', { direction: 'recvonly' });
      }
      pc.onicecandidate = (e) => {
        if (e.candidate) void sendSignal(remoteId, 'ice', e.candidate.toJSON());
      };
      pc.ontrack = (e) => {
        const stream = e.streams[0] ?? new MediaStream([e.track]);
        streams.set(remoteId, stream);
        updateRemotes();
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed') {
          try {
            pc.restartIce();
          } catch {
            /* старый браузер */
          }
        }
        updateRemotes();
      };
      return pc;
    };

    const closePeer = (id: string) => {
      const pc = pcs.get(id);
      if (pc) {
        try {
          pc.close();
        } catch {
          /* уже закрыт */
        }
      }
      pcs.delete(id);
      streams.delete(id);
      names.delete(id);
      pendingIce.delete(id);
      offered.delete(id);
      updateRemotes();
    };

    const makeOffer = async (peer: PeerInfo) => {
      if (offered.has(peer.peerId)) return;
      offered.add(peer.peerId);
      try {
        const pc = ensurePc(peer.peerId, peer.name, peer.role);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await sendSignal(peer.peerId, 'offer', { type: offer.type, sdp: offer.sdp });
      } catch {
        offered.delete(peer.peerId);
      }
    };

    const handleSignal = async (sig: IncomingSignal) => {
      const from = sig.from;
      let payload: unknown = null;
      try {
        payload = typeof sig.payload === 'string' ? JSON.parse(sig.payload) : sig.payload;
      } catch {
        return;
      }
      if (sig.kind === 'bye') {
        closePeer(from);
        return;
      }
      const info = names.get(from) ?? { peerId: from, name: 'Участник', role: 'student' as const };
      try {
        if (sig.kind === 'offer') {
          const pc = ensurePc(from, info.name, info.role);
          await pc.setRemoteDescription(payload as RTCSessionDescriptionInit);
          await flushIce(from, pc);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await sendSignal(from, 'answer', { type: answer.type, sdp: answer.sdp });
        } else if (sig.kind === 'answer') {
          const pc = ensurePc(from, info.name, info.role);
          if (!pc.remoteDescription) {
            await pc.setRemoteDescription(payload as RTCSessionDescriptionInit);
            await flushIce(from, pc);
          }
        } else if (sig.kind === 'ice') {
          const pc = ensurePc(from, info.name, info.role);
          const cand = payload as RTCIceCandidateInit;
          if (pc.remoteDescription) await pc.addIceCandidate(cand).catch(() => undefined);
          else {
            const q = pendingIce.get(from) ?? [];
            q.push(cand);
            pendingIce.set(from, q);
          }
        }
      } catch {
        /* повреждённый сигнал пропускаем */
      }
      updateRemotes();
    };

    const poll = async () => {
      if (!alive || !myPeerId) return;
      try {
        const data = await postVideo<{ peers: PeerInfo[]; signals: IncomingSignal[] }>({
          action: 'poll',
          peerId: myPeerId,
          ...authBody(),
        });
        if (!alive) return;
        const active = new Set(data.peers.map((p) => p.peerId));
        for (const p of data.peers) {
          const old = names.get(p.peerId);
          if (!old || old.name !== p.name) names.set(p.peerId, p);
          // Оффер создаёт участник с меньшим id — так ровно один из пары начинает соединение.
          if (myPeerId < p.peerId && !pcs.has(p.peerId)) void makeOffer(p);
        }
        for (const id of [...names.keys()]) {
          if (id !== myPeerId && !active.has(id)) closePeer(id);
        }
        updateRemotes();
        for (const sig of data.signals) await handleSignal(sig);
      } catch (e) {
        if ((e as { status?: number }).status === 401) {
          if (alive) setRoomNote('Сессия класса закончилась. Закрой звонок и войди в класс заново.');
        } else if ((e as { status?: number }).status === 404) {
          if (alive) setRoomNote('Звонок сброшен сервером. Закрой окно и нажми «Видеосвязь» снова.');
        }
      }
    };

    const start = async () => {
      setStatus('starting');
      setError('');
      setRoomNote('');
      setRemotes([]);
      try {
        let media: MediaStream | null = null;
        if (!listenOnly) {
          media = await getLocalMedia();
          if (!alive) {
            media.getTracks().forEach((t) => t.stop());
            return;
          }
          localRef.current = media;
          setLocalStream(media);
          setMicOn(true);
          setCamOn(true);
        } else {
          localRef.current = null;
          setLocalStream(null);
        }
        const joined = await postVideo<{ peerId: string; room: string; peers: PeerInfo[] }>({
          action: 'join',
          ...authBody(),
        });
        if (!alive) {
          await postVideo({ action: 'leave', peerId: joined.peerId, ...authBody() }).catch(() => undefined);
          return;
        }
        myPeerId = joined.peerId;
        setPeerId(joined.peerId);
        for (const p of joined.peers) names.set(p.peerId, p);
        for (const p of joined.peers) if (myPeerId < p.peerId) void makeOffer(p);
        updateRemotes();
        setStatus('live');
        pollTimer = window.setInterval(() => void poll(), POLL_MS);
        void poll();
      } catch (e) {
        if (!alive) return;
        localRef.current?.getTracks().forEach((t) => t.stop());
        localRef.current = null;
        setLocalStream(null);
        const name = (e as { name?: string })?.name ?? '';
        if (name) {
          setError(plainMediaError(e));
        } else {
          const statusCode = (e as { status?: number }).status;
          const message = (e as Error).message || 'Сервер звонка не ответил.';
          setError(
            statusCode === 503
              ? 'Видеосвязь недоступна: у этого адреса нет базы класса. Открой сайт, где работает режим класса.'
              : message,
          );
        }
        setStatus('error');
      }
    };

    void start();

    return () => {
      alive = false;
      window.clearInterval(pollTimer);
      if (myPeerId) void postVideo({ action: 'leave', peerId: myPeerId, ...authBody() }).catch(() => undefined);
      for (const pc of pcs.values()) {
        try {
          pc.close();
        } catch {
          /* уже закрыт */
        }
      }
      pcs.clear();
      const local = localRef.current;
      if (local) local.getTracks().forEach((t) => t.stop());
      localRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, listenOnly]);

  const toggleMic = () => {
    const track = localRef.current?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setMicOn(track.enabled);
  };

  const toggleCam = () => {
    const track = localRef.current?.getVideoTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setCamOn(track.enabled);
  };

  const leave = () => {
    if (peerId) void postVideo({ action: 'leave', peerId, ...authBody() }).catch(() => undefined);
    onClose();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') leave();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peerId]);

  const inCall = status === 'live';
  const hasVideo = !!localStream?.getVideoTracks().length;
  const hasAudio = !!localStream?.getAudioTracks().length;

  return (
    <div className="video-backdrop" role="presentation">
      <div className="video-modal" role="dialog" aria-modal="true" aria-label={`Видеосвязь класса ${code}`}>
        <div className="video-head">
          <div>
            <h2>Код {code}</h2>
            <p className="video-room">Прямой звонок WebRTC · комната класса {code}</p>
          </div>
          <button type="button" className="icon-btn video-close" onClick={leave} aria-label="Закрыть видеосвязь">
            <Icon name="cross" size={24} />
          </button>
        </div>

        {fallbackNote && (
          <div className="video-note" role="status">
            {fallbackNote}
          </div>
        )}

        <div className="video-stage">
          {status === 'error' && (
            <div className="video-message video-error" role="alert">
              <span className="video-msg-icon">
                <Icon name="camera" size={30} />
              </span>
              <h3>Камера и микрофон не включились</h3>
              <p>{error}</p>
              <div className="video-message-actions">
                <button type="button" className="btn block" onClick={() => setAttempt((a) => a + 1)}>
                  Попробовать снова
                </button>
                <button
                  type="button"
                  className="btn block ghost"
                  onClick={() => {
                    setListenOnly(true);
                    setAttempt((a) => a + 1);
                  }}
                >
                  Войти без камеры и микрофона
                </button>
              </div>
            </div>
          )}

          {status === 'starting' && (
            <div className="video-message" role="status">
              <span className="video-msg-icon">
                <Icon name="camera" size={30} />
              </span>
              <h3>{listenOnly ? 'Подключаюсь к классу…' : 'Включаю камеру и микрофон…'}</h3>
              <p>Если браузер спросит разрешение — нажми «Разрешить». Видео идёт напрямую между участниками и не записывается.</p>
            </div>
          )}

          {inCall && (
            <div className={`video-grid${remotes.length === 0 ? ' solo' : ''}`}>
              <div className="video-tile self">
                {hasVideo && camOn ? (
                  <video ref={selfVideoRef} className="video-feed mirror" autoPlay playsInline muted />
                ) : (
                  <div className="video-avatar" aria-hidden>
                    {selfName.trim().charAt(0).toUpperCase() || 'Я'}
                  </div>
                )}
                <span className="video-name">
                  {selfName || 'Я'} · ты{!hasVideo || !camOn ? ' · камера выкл' : ''}
                  {!hasAudio ? ' · без микрофона' : !micOn ? ' · микрофон выкл' : ''}
                </span>
              </div>
              {remotes.map((r) => (
                <div className="video-tile" key={r.peerId}>
                  {r.stream && r.stream.getVideoTracks().length > 0 ? (
                    <RemoteVideo stream={r.stream} />
                  ) : (
                    <div className="video-avatar" aria-hidden>
                      {r.name.trim().charAt(0).toUpperCase() || 'У'}
                    </div>
                  )}
                  <span className="video-name">
                    {r.name}
                    {r.stream ? '' : r.state === 'connecting' || r.state === 'new' ? ' · подключается…' : ' · без видео'}
                  </span>
                </div>
              ))}
              {remotes.length === 0 && (
                <div className="video-waiting">
                  <b>Ты в комнате класса.</b>
                  <p>Нажми «Видеосвязь» на своём устройстве — или попроси наставника и одноклассников открыть вкладку «Мой класс» и нажать «Видеосвязь». Все в классе {code} попадают сюда.</p>
                </div>
              )}
            </div>
          )}
        </div>

        {roomNote && (
          <div className="video-note" role="status">
            {roomNote}
          </div>
        )}

        <div className="video-controls">
          {inCall && (
            <>
              <button
                type="button"
                className={`video-ctl${micOn && hasAudio ? '' : ' off'}`}
                onClick={toggleMic}
                disabled={!hasAudio}
                aria-pressed={hasAudio && micOn}
              >
                <Icon name={hasAudio && micOn ? 'mic' : 'mute'} size={24} />
                <span>{!hasAudio ? 'Нет микрофона' : micOn ? 'Микрофон вкл' : 'Микрофон выкл'}</span>
              </button>
              <button
                type="button"
                className={`video-ctl${camOn && hasVideo ? '' : ' off'}`}
                onClick={toggleCam}
                disabled={!hasVideo}
                aria-pressed={hasVideo && camOn}
              >
                <Icon name="camera" size={24} />
                <span>{!hasVideo ? 'Нет камеры' : camOn ? 'Камера вкл' : 'Камера выкл'}</span>
              </button>
            </>
          )}
          <button type="button" className="video-ctl leave" onClick={leave}>
            <Icon name="cross" size={24} />
            <span>{inCall ? 'Выйти из звонка' : 'Закрыть'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop());
}

function roomErrorText(error: unknown): string {
  const status = (error as { status?: number })?.status;
  if (status === 401) return 'Сессия класса закончилась. Закройте окно и войдите в класс заново.';
  if (status === 404) return 'Класс не найден на сервере. Обновите страницу или войдите в класс заново.';
  if (status === 503) return 'Видеосвязь недоступна: у этого адреса нет базы класса. Откройте сайт, где работает режим класса.';
  return (error as Error)?.message || 'Сервер не выдал комнату класса. Нажмите «Попробовать снова».';
}

type View = 'preview' | 'joining' | 'call' | 'webrtc';
type MediaState = 'checking' | 'ready' | 'blocked';

/**
 * Звонок класса: встроенная комната свободного публичного Jitsi Meet, запасной вариант — WebRTC.
 *
 * Окно рендерится порталом в .app (или body). Карточка ученика и экран
 * анимируются через transform, а внутри предка с transform position: fixed
 * считается от него, а не от окна браузера: фон получался высотой с карточку,
 * и окно видео уезжало вверх за край экрана (обрезка при высоте 800–900 px).
 */
export function VideoCall(props: Props) {
  const host = typeof document !== 'undefined' ? (document.querySelector('.app') ?? document.body) : null;
  return host ? createPortal(<VideoCallDialog {...props} />, host) : <VideoCallDialog {...props} />;
}

function VideoCallDialog({ code, selfName, auth, onClose }: Props) {
  const [view, setView] = useState<View>('preview');
  const [attempt, setAttempt] = useState(0);
  const [room, setRoom] = useState('');
  const [roomError, setRoomError] = useState('');
  const [mediaState, setMediaState] = useState<MediaState>('checking');
  const [mediaError, setMediaError] = useState('');
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [joinWithMedia, setJoinWithMedia] = useState(true);
  const [joinNonce, setJoinNonce] = useState(0);
  const [jitsiError, setJitsiError] = useState('');
  const [iframeReady, setIframeReady] = useState(false);
  const [inCall, setInCall] = useState(false);

  const previewRun = useRef(0);
  const localRef = useRef<MediaStream | null>(null);
  const selfVideoRef = useRef<HTMLVideoElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<JitsiApi | null>(null);
  const closedRef = useRef(false);
  const authRef = useRef(auth);
  authRef.current = auth;
  const roomRef = useRef(room);
  roomRef.current = room;
  const selfNameRef = useRef(selfName);
  selfNameRef.current = selfName;
  const joinWithMediaRef = useRef(joinWithMedia);
  joinWithMediaRef.current = joinWithMedia;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const authBody = useCallback(
    () =>
      authRef.current.role === 'student'
        ? { token: authRef.current.token }
        : { code: authRef.current.code, teacherToken: authRef.current.teacherToken },
    [],
  );

  const stopPreview = useCallback(() => {
    previewRun.current += 1;
    const stream = localRef.current;
    localRef.current = null;
    stopStream(stream);
    setLocalStream(null);
  }, []);

  const disposeJitsi = useCallback(() => {
    const api = apiRef.current;
    apiRef.current = null;
    if (api) {
      try {
        api.dispose();
      } catch {
        /* окно уже закрыто */
      }
    }
  }, []);

  const close = useCallback(() => {
    if (closedRef.current) return;
    closedRef.current = true;
    previewRun.current += 1;
    const stream = localRef.current;
    localRef.current = null;
    stopStream(stream);
    disposeJitsi();
    onCloseRef.current();
  }, [disposeJitsi]);

  // Фон не прокручивается, пока открыто окно видеосвязи.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
      previewRun.current += 1;
      const stream = localRef.current;
      localRef.current = null;
      stopStream(stream);
      const api = apiRef.current;
      apiRef.current = null;
      if (api) {
        try {
          api.dispose();
        } catch {
          /* окно уже закрыто */
        }
      }
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);

  // Предпросмотр и имя защищённой комнаты. Отказ камеры не ломает страницу.
  useEffect(() => {
    if (view !== 'preview') return;
    let cancelled = false;
    const run = ++previewRun.current;
    setMediaState('checking');
    setMediaError('');
    setRoomError('');

    void postVideo<{ room: string }>({ action: 'room', ...authBody() })
      .then((data) => {
        if (!cancelled) setRoom(data.room);
      })
      .catch((error) => {
        if (!cancelled) setRoomError(roomErrorText(error));
      });

    void getLocalMedia()
      .then((stream) => {
        if (cancelled || run !== previewRun.current) {
          stopStream(stream);
          return;
        }
        localRef.current = stream;
        setLocalStream(stream);
        setMediaState('ready');
      })
      .catch((error) => {
        if (cancelled || run !== previewRun.current) return;
        setMediaState('blocked');
        setMediaError(plainMediaError(error));
      });

    return () => {
      cancelled = true;
      if (run === previewRun.current) previewRun.current += 1;
      const stream = localRef.current;
      localRef.current = null;
      stopStream(stream);
      setLocalStream(null);
    };
  }, [attempt, authBody, view]);

  useEffect(() => {
    const el = selfVideoRef.current;
    if (!el) return;
    el.srcObject = localStream;
    if (localStream) void el.play().catch(() => undefined);
  }, [localStream]);

  // Вход в Jitsi. Если внешний скрипт не загрузился, включается запасной WebRTC.
  useEffect(() => {
    if (joinNonce === 0) return;
    let cancelled = false;
    setJitsiError('');
    setIframeReady(false);
    setInCall(false);
    const start = async () => {
      try {
        const targetRoom = roomRef.current;
        if (!targetRoom) throw new Error('комната класса ещё не готова');
        const ctor = await loadJitsiApi(JITSI_DOMAIN);
        if (cancelled) return;
        const mount = mountRef.current;
        if (!mount) throw new Error('не найдено место для окна видеосвязи');
        mount.replaceChildren();
        const api = new ctor(JITSI_DOMAIN, {
          roomName: targetRoom,
          parentNode: mount,
          width: '100%',
          height: '100%',
          userInfo: { displayName: selfNameRef.current || 'Участник' },
          configOverwrite: {
            startWithAudioMuted: !joinWithMediaRef.current,
            startWithVideoMuted: !joinWithMediaRef.current,
            prejoinConfig: { enabled: false },
            disableDeepLinking: true,
            enableWelcomePage: false,
            requireDisplayName: false,
          },
          interfaceConfigOverwrite: {
            SHOW_JITSI_WATERMARK: false,
            SHOW_WATERMARK_FOR_GUESTS: false,
            MOBILE_APP_PROMO: false,
            HIDE_INVITE_MORE_HEADER: true,
            DEFAULT_BACKGROUND: '#071426',
          },
        });
        if (cancelled) {
          try {
            api.dispose();
          } catch {
            /* уже закрыт */
          }
          return;
        }
        apiRef.current = api;
        try {
          const iframe = api.getIFrame?.();
          if (iframe) {
            iframe.setAttribute('allow', 'camera; microphone; fullscreen; display-capture; autoplay; clipboard-write');
            iframe.setAttribute('allowfullscreen', 'true');
            iframe.addEventListener('error', () => {
              if (cancelled) return;
              setJitsiError('встроенное окно Jitsi не открылось');
              disposeJitsi();
              setView('webrtc');
            });
          }
        } catch {
          /* старый API без getIFrame */
        }
        api.addListener?.('videoConferenceJoined', () => {
          if (!cancelled) setInCall(true);
        });
        api.addListener?.('videoConferenceLeft', () => {
          if (!cancelled) setInCall(false);
        });
        api.addListener?.('readyToClose', () => {
          if (!cancelled) close();
        });
        setIframeReady(true);
        setView('call');
      } catch (error) {
        if (cancelled) return;
        setJitsiError(error instanceof Error ? error.message : 'сервер Jitsi недоступен');
        setView('webrtc');
      }
    };
    void start();
    return () => {
      cancelled = true;
      const api = apiRef.current;
      apiRef.current = null;
      if (api) {
        try {
          api.dispose();
        } catch {
          /* уже закрыт */
        }
      }
    };
  }, [joinNonce, close, disposeJitsi]);

  const enterJitsi = (withMedia: boolean) => {
    if (!room || view !== 'preview') return;
    stopPreview();
    setJoinWithMedia(withMedia);
    setJitsiError('');
    setJoinNonce((n) => n + 1);
    setView('joining');
  };

  const backdropClose = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) close();
  };

  if (view === 'webrtc') {
    const note = jitsiError
      ? `Встроенную комнату Jitsi открыть не удалось (${jitsiError}). Включён запасной способ — прямой звонок WebRTC.`
      : 'Включён запасной способ — прямой звонок WebRTC.';
    return <WebRtcCall code={code} selfName={selfName} auth={auth} onClose={close} fallbackNote={note} />;
  }

  const hasVideo = !!localStream?.getVideoTracks().length;
  const hasAudio = !!localStream?.getAudioTracks().length;
  const inJitsi = view === 'joining' || view === 'call';

  return (
    <div className="video-backdrop" role="presentation" onMouseDown={backdropClose}>
      <div
        className={`video-modal${inJitsi ? ' is-call' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={`Видеосвязь класса ${code}`}
      >
        <div className="video-head">
          <div className="video-head-text">
            <h2>Код {code}</h2>
            <p className="video-room">
              {inJitsi
                ? inCall
                  ? 'Комната открыта · Jitsi Meet'
                  : 'Подключаюсь к комнате класса…'
                : room
                  ? `Закрытая комната класса ${code}`
                  : 'Открываю комнату класса…'}
            </p>
          </div>
          <button type="button" className="icon-btn video-close" onClick={close} aria-label="Закрыть видеосвязь">
            <Icon name="cross" size={24} />
          </button>
        </div>

        {inJitsi ? (
          <div className="video-stage">
            <div className="video-jitsi-stage">
              <div ref={mountRef} className="video-jitsi-mount" />
              {!iframeReady && (
                <div className="video-message video-jitsi-loading" role="status">
                  <span className="video-msg-icon">
                    <Icon name="camera" size={30} />
                  </span>
                  <h3>Открываю комнату видеосвязи…</h3>
                  <p>Соединение идёт через бесплатный публичный Jitsi Meet. Видео и звук не записываются.</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="video-stage">
            {mediaState === 'checking' && !roomError && (
              <div className="video-message" role="status">
                <span className="video-msg-icon">
                  <Icon name="camera" size={30} />
                </span>
                <h3>Включаю камеру и микрофон…</h3>
                <p>Если браузер спросит разрешение — нажмите «Разрешить». Можно войти и без камеры с микрофоном.</p>
              </div>
            )}
            {mediaState === 'blocked' && !roomError && (
              <div className="video-message video-error" role="alert">
                <span className="video-msg-icon">
                  <Icon name="camera" size={30} />
                </span>
                <h3>Камера и микрофон не включились</h3>
                <p>{mediaError}</p>
              </div>
            )}
            {roomError && (
              <div className="video-message video-error" role="alert">
                <span className="video-msg-icon">
                  <Icon name="info" size={30} />
                </span>
                <h3>Комната класса не открылась</h3>
                <p>{roomError}</p>
              </div>
            )}
            {mediaState === 'ready' && !roomError && (
              <div className="video-grid solo">
                <div className="video-tile self">
                  {hasVideo ? (
                    <video ref={selfVideoRef} className="video-feed mirror" autoPlay playsInline muted />
                  ) : (
                    <div className="video-avatar" aria-hidden>
                      {selfName.trim().charAt(0).toUpperCase() || 'Я'}
                    </div>
                  )}
                  <span className="video-name">
                    {selfName || 'Участник'} · предпросмотр{!hasVideo ? ' · без камеры' : ''}
                    {!hasAudio ? ' · без микрофона' : ''}
                  </span>
                </div>
                <div className="video-waiting">
                  <b>{auth.role === 'student' ? 'Ты' : 'Вы'} в комнате класса {code}.</b>
                  <p>
                    {auth.role === 'student' ? 'Нажми' : 'Нажмите'} «Войти в комнату» — откроется встроенная видеосвязь Jitsi Meet. Наставник и ученики класса
                    попадают в одну комнату. Окно можно закрыть в любой момент, стол останется на месте.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {inJitsi && jitsiError && (
          <div className="video-note" role="status">
            {jitsiError}
          </div>
        )}

        <div className="video-controls">
          {inJitsi ? (
            <button type="button" className={`video-ctl${inCall ? ' leave' : ''}`} onClick={close}>
              <Icon name={inCall ? 'cross' : 'back'} size={24} />
              <span>{inCall ? 'Выйти из звонка' : 'Вернуться к работе'}</span>
            </button>
          ) : roomError ? (
            <>
              <button type="button" className="video-ctl" onClick={() => setAttempt((n) => n + 1)}>
                <Icon name="replay" size={24} />
                <span>Попробовать снова</span>
              </button>
              <button type="button" className="video-ctl leave" onClick={close}>
                <Icon name="back" size={24} />
                <span>Вернуться к работе</span>
              </button>
            </>
          ) : mediaState === 'ready' ? (
            <>
              <button type="button" className="video-ctl enter" onClick={() => enterJitsi(true)} disabled={!room}>
                <Icon name="video" size={24} />
                <span>Войти в комнату</span>
              </button>
              <button type="button" className="video-ctl" onClick={() => enterJitsi(false)} disabled={!room}>
                <Icon name="mute" size={24} />
                <span>Без камеры и микрофона</span>
              </button>
              <button type="button" className="video-ctl leave" onClick={close}>
                <Icon name="back" size={24} />
                <span>Вернуться к работе</span>
              </button>
            </>
          ) : mediaState === 'blocked' ? (
            <>
              <button type="button" className="video-ctl" onClick={() => setAttempt((n) => n + 1)}>
                <Icon name="replay" size={24} />
                <span>Попробовать снова</span>
              </button>
              <button type="button" className="video-ctl enter" onClick={() => enterJitsi(false)} disabled={!room}>
                <Icon name="video" size={24} />
                <span>Войти без камеры и микрофона</span>
              </button>
              <button type="button" className="video-ctl leave" onClick={close}>
                <Icon name="back" size={24} />
                <span>Вернуться к работе</span>
              </button>
            </>
          ) : (
            <>
              <button type="button" className="video-ctl" onClick={() => enterJitsi(false)} disabled={!room}>
                <Icon name="video" size={24} />
                <span>Войти без камеры и микрофона</span>
              </button>
              <button type="button" className="video-ctl leave" onClick={close}>
                <Icon name="back" size={24} />
                <span>Вернуться к работе</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
