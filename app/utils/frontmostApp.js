// The name of the application currently in front, on macOS.
//
// ps-list, which app exclusions use, reports what is running rather than what
// has focus. macOS asks for Automation permission the first time this runs
// from a packaged build; the caller handles the rejection.

import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)

const SCRIPT = 'tell application "System Events" to get name of first application process whose frontmost is true'

// null when nothing is frontmost: a fast user switch, or a locked screen.
async function frontmostApp ({ exec = run, timeout = 3000 } = {}) {
  const { stdout } = await exec('osascript', ['-e', SCRIPT], { timeout })
  return stdout.trim() || null
}

export { SCRIPT }
export default frontmostApp
