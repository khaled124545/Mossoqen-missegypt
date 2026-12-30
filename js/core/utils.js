const uuid = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
  const r = Math.random() * 16 | 0;
  return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
});
const now = () => new Date().toISOString();
const round2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
const fmt = n => round2(n).toFixed(2);
