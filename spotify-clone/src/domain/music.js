// Canonical domain definitions now live in `entities.js`. This module
// remains as a re-export so older imports keep working while the app
// settles on the standalone Aurora domain layout.
export {
  ENTITY_TYPES,
  SOURCES,
  slugify,
  createSharePath,
  createAppUrl,
  createId,
  createAuroraId,
  makeEntityId,
  parseEntityId,
  entitySource,
  rawEntityId,
  asArray,
} from './entities.js';
