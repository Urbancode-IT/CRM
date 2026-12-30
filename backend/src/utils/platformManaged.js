const { DEFAULT_CUSTOM_DOMAIN, DEFAULT_STORAGE } = require('../constants/systemExtras');

/** Settings only a Super Admin may change, with the value a business sees before anything is saved. */
const MANAGED = {
  api: { webhookUrl: '', webhooksEnabled: false },
  customDomain: DEFAULT_CUSTOM_DOMAIN,
  storage: { provider: DEFAULT_STORAGE.provider },
};

/** True if `incoming` changes one of them. A form that sends back what it loaded is fine. */
function platformManagedChange(settings, incoming) {
  return Object.entries(MANAGED).some(([group, fields]) =>
    Object.entries(fields).some(([key, initial]) => {
      const next = incoming[group]?.[key];
      if (next === undefined || next === null) return false;
      return String(next).trim() !== String(settings[group]?.[key] ?? initial);
    })
  );
}

module.exports = { platformManagedChange };
