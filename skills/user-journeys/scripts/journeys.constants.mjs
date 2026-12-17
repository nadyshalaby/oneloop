// What the build checks the sources against.

export const STATES = Object.freeze(['ok', 'gap', 'bad', 'planned', 'unseen']);
export const FINDING_KINDS = Object.freeze(['problem', 'risk', 'suggestion']);
export const SIZES = Object.freeze(['small', 'medium', 'large']);
export const INVENTORY_KINDS = Object.freeze(['screen', 'person', 'way in', 'action', 'message', 'timer', 'state']);
export const SITUATIONS = Object.freeze(['mistake', 'nothing', 'stop', 'refused', 'fails', 'limit', 'again', 'phone']);

export const SHORT_NAME_LETTERS = 21; // what fits in a box on the map
export const LINK_LABEL_LETTERS = 16; // what fits between two boxes
export const MAP_COLUMNS = 6;
export const FIRST_DECISIONS = 10;
export const STORY_SENTENCES = 3;
export const FEWEST_WORDS = 7; // under this a text is a label, not a sentence

export const UNCHECKED = 'unchecked:';
export const ASSUMED = 'assumed:'; // made up by whoever drew the sketch, and listed on the page

// Words a business owner would stop at. One of them passes when `words` explains it, or inside a quote.
export const TECHNICAL_WORDS = Object.freeze([
  'api', 'apis', 'endpoint', 'endpoints', 'backend', 'back-end', 'frontend', 'front-end', 'modal', 'modals', 'toast', 'toasts', 'snackbar',
  'drawer', 'dropdown', 'tooltip', 'breadcrumb', 'cta', 'ctas', 'ux', 'ui', 'onboarding', 'rbac', 'auth', 'oauth', 'sso', 'jwt', 'token', 'tokens',
  'webhook', 'webhooks', 'payload', 'schema', 'database', 'db', 'query', 'cache', 'cached', 'cron', 'queue worker', 'middleware', 'component',
  'components', 'render', 'rendered', 'renders', 'route', 'routes', 'routing', 'repo', 'repository', 'codebase', 'deploy', 'deployed', 'deployment',
  'localhost', 'prod', 'staging', 'mvp', 'crud', 'async', 'sync error', 'null', 'undefined', 'boolean', 'enum', 'json', 'regex', 'viewport',
  'responsive', 'breakpoint', 'empty state', 'edge case', 'edge cases', 'happy path', 'unhappy path', 'user flow', 'persona', 'personas', 'mock',
  'mocked', 'stub', 'hardcoded', 'hard-coded', 'legacy', 'deprecated', 'refactor', 'latency', 'idempotent', 'rate limit', 'rate-limited', 'timeout',
]);

export const SALES_WORDS = Object.freeze(['seamless', 'seamlessly', 'simply', 'robust', 'powerful', 'effortless', 'effortlessly', 'intuitive', 'leverage']);

// Pointing at something the reader has to hunt for.
export const HUNTING = /\b(see above|see below|the above|as mentioned|as said|mentioned earlier|mentioned above|aforementioned|as noted|the former|the latter)\b/i;
