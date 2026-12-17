// Chạy trước khi trang hiện ra để không nháy màu. Chỉ có sáng và tối, mặc định là sáng.
try {
	var isDark = window.localStorage.getItem("filmlink-theme") === "dark";
	document.documentElement.classList.toggle("dark", isDark);
	document.documentElement.dataset.theme = isDark ? "dark" : "light";
} catch {
	// Keep the default light appearance when storage is unavailable.
}
