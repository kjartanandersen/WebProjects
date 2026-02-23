
function uid() {
  return crypto.randomUUID?.() ?? `id_${Math.random().toString(16).slice(2)}`;
}

export {uid};