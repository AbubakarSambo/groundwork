// Load a library from wherever it is installed: this tool installs nothing, it borrows api/node_modules.
const path = require('path');

const API_MODULES = path.resolve(__dirname, '../../../../../api/node_modules');

module.exports = function need(name) {
  try {
    return require(name);
  } catch (_) {
    return require(path.join(API_MODULES, name));
  }
};
