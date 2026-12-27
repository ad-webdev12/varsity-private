// Turns text into 384 numbers that capture its meaning, using all-MiniLM-L6-v2 on this device.
// Tokenizer: standard uncased BERT WordPiece.
const MAX_TOKENS = 128;

export function makeTokenizer(vocab) {
  const ids = new Map(vocab.map((w, i) => [w, i]));
  const UNK = ids.get("[UNK]"), CLS = ids.get("[CLS]"), SEP = ids.get("[SEP]");
  return (text) => {
    const clean = text.toLowerCase().normalize("NFD").replace(/\p{Mn}/gu, "");
    const out = [CLS];
    for (const word of clean.match(/[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu) ?? []) {
      const pieces = [];
      for (let at = 0; at < word.length;) {
        let end = word.length, id;
        while (end > at && (id = ids.get((at ? "##" : "") + word.slice(at, end))) === undefined) end--;
        if (end === at) { pieces.splice(0, pieces.length, UNK); break; }
        pieces.push(id);
        at = end;
      }
      out.push(...pieces);
    }
    return [...out.slice(0, MAX_TOKENS - 1), SEP];
  };
}

export function makeEmbedder(ort, session, vocab) {
  const tokenize = makeTokenizer(vocab);
  const embedOne = async (text) => {
    const ids = tokenize(text), n = ids.length;
    const tensor = (values) => new ort.Tensor("int64", BigInt64Array.from(values, BigInt), [1, n]);
    const out = await session.run({ input_ids: tensor(ids), attention_mask: tensor(ids.map(() => 1)), token_type_ids: tensor(ids.map(() => 0)) });
    const { data, dims } = out.last_hidden_state ?? Object.values(out)[0];
    const size = dims[2], v = new Float32Array(size);
    for (let t = 0; t < n; t++) for (let i = 0; i < size; i++) v[i] += data[t * size + i];
    const length = Math.hypot(...v);
    return v.map((x) => x / length);
  };
  return async (texts) => {
    const out = [];
    for (const t of texts) out.push(await embedOne(t));
    return out;
  };
}

export const similarity = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
