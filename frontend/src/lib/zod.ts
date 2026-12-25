import { z } from 'zod'

// Keep Zod 4 off dynamic code generation under the strict production CSP.
z.config({ jitless: true })

export { z }
