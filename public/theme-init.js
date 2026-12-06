try {
	var stored = window.localStorage.getItem("filmlink-theme");
	var mode = stored === "light" || stored === "dark" || stored === "system" ? stored : "system";
	var prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
	var isDark = mode === "dark" || (mode === "system" && prefersDark);
	document.documentElement.classList.toggle("dark", isDark);
	document.documentElement.dataset.theme = mode;
} catch {
	// Keep the system/default appearance when storage is unavailable.
}
