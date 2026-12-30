// ---------- Audit ----------
function audit(action, entityType, entityId, details) {
  DB.auditLogs.push({ id: uuid(), userId: STATE.userId, action, entityType, entityId, timestamp: now(), details: details || null });
}
