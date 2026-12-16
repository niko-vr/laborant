import { createHash } from 'node:crypto';

const WORD = /[A-Za-zА-Яа-яЁё0-9]+/g;

export const normalizeWord = (word: string): string =>
  word.toLowerCase().replace(/ё/g, 'е').trim().replace(/\s+/g, ' ');

export const hashWord = (word: string): string =>
  createHash('sha256').update(normalizeWord(word)).digest('hex');

export const hashesOfWords = (text: string): string[] =>
  (text.match(WORD) ?? []).map(hashWord);

/** sha256 hashes of normalized private words: no raw names or places in source. */
export const PRIVATE_WORD_HASHES: ReadonlySet<string> = new Set([
  '4eb0be4c4544149521753b8f9f596f571932de313ff2ee53aae4c6d02f42a5eb',
  '10cdb01db5a7e3ab3a95be3206bf6c5fe23b174b0df14b008027d873942aca47',
  'f37b215f1f80135bca23516ad1c05bb52f0808f6e2ce92b88ab8f1be1c5ea90a',
  '2e4297994c378ab70e2fb1089917c4695ca1687ae9747a3acb48c837f1bf02bb',
  'f22011cae05319ba3cfcffaf06ef122843e4055d073cbd2b86c1099b71c54ee8',
  '0218a0099082ccad5eb89fcf294aba6e1254dbb9d0b448b595b8afa747626fe3',
  '294e6da839de18368d2cb1e874cd3fb08eca9e8cc19fe5d6db574cc449da75af',
  '3bfa84a420dde3bc67c3495ecb025920a8443d5fcb954296cf1362bbe1490ba8',
  '39cff82b2b8f2303a61f36f284b49459bfa68f1a119fe30ea3e314274ba7640c',
  'cf7b308e6dce188a748fb477478977ba0cd1f72838376d824d269ab9d88ab46e',
  'c08a1749f18455682837634c29901ad94660a5e1d6b75ff1f72eade488da89c0',
  'ae9e5f4b0a605bc95cd6ec995d8ff27a8d2af9e0f1d0cad0b907e5778bc1a8cf',
  '85f469a0b274caa3732b6b2cda71c341f6eadd28fcb0fa02a1a723d91a80011d',
  'a63b8cfaeb83a1dd791dc02562711bec7c5800c8107345edfd6bdf3d453c5479',
  '0594154d6ce2438e4b8dba1531a00018692a361d71272527228d3a46885c2cfd',
  '93042766b4eee8ec9435423a38fa5135130c5b1388e17fc87ce3fe4ad73b046b',
  'bbc4dc71eea03b0f2d0f1d9d4c6df4a710556df9c9c00f4b147ea0fc6f78d131',
  '0ae018a2fe092cbd63faad757113d1b5222b8ba8298e24f955395218125c773e',
  '2d928c0256cf6f3a018d340eb229b434a38ebaa95f670e43a395eac2845461e1',
  '032a7eac449d99589cb4ca61a9cbf0998bae7cec369b7b0709fea9c80cb094b6',
  '494b5053c0d8c9b8c4e6d667d25b66aa6987f5c931ccb38cdfaf894efc09ecef',
  '2f2639aa41ca6a7ac30ba2ebc45fcd2834d8890e042dafbeebeaaf0c4edf49f7',
  '51d7d3f6e48ee30ec8ee5192dbd3efbafe638c53c93e6f6d718470aaffeb4141',
  'c73377601ea39a7b1bbc9cb8b45743346e54a52d60499dd9b0edf5b281b8c213',
  'db5bfefd56f2517469487e90bf31afd0753731c44576623d58e25e5b31a656a0',
  'acb5bca242fbdc2566718289791e7e35a396766f221b954314dd3818c3c2ea70',
  'e148e09e2f44727ff843a5ff09da7f929a5bad53d8b8d445b73ddf05fcfa2214',
  '10ec2c3f0bb079721ec4e66b5a82a5ae626fb3d1a1097fbe7506d83847e8485f',
  'b847a4492fb6d353994b5190f01284588b438f42046694b32e5d0d08c90e4064',
  'f1327c2afbbb2909406e222ca8258174c6a56af23c94d029893a37892da3a9ae',
]);

export const privateWordHashesIn = (text: string): string[] => {
  const found = new Set<string>();
  for (const hash of hashesOfWords(text)) {
    if (PRIVATE_WORD_HASHES.has(hash)) found.add(hash);
  }
  return [...found];
};
