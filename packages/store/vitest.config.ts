import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
	resolve: {
		alias: {
			"@demo-payroll/core": path.resolve(__dirname, "../payroll-core/src/index.ts"),
		},
	},
});
