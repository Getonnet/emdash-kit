// Serverdelen av SEO-sjekken: gjør ingenting selv, men registrerer pluginen så EmDash laster panelet (admin.tsx) i
// editoren. Legges til av defineKit når seo er slått på (index.mjs).
import { definePlugin } from "emdash";

export function createPlugin(options: { adminEntry: string; version: string }) {
	return definePlugin({
		id: "emdash-kit-seo",
		// Vises under Utvidelser (super admin)
		displayName: "SEO-sjekk i editoren",
		version: options.version,
		admin: { entry: options.adminEntry },
	});
}
