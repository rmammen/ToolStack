// Browser stand-in for node:fs, used only to load the tool catalog in server/agent/tools.js.
import data from '../../src/data/tools.json'
export function readFileSync() { return JSON.stringify(data) }
export default { readFileSync }
