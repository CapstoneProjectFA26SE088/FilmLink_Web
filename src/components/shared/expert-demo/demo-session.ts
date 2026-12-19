export type ExpertEvent = { id: string; title: string; date: string; location: string; description: string; capacity: number; registered: number; host: string };

const eventKey = "filmlink-expert-events-demo-v1";

export const eventFixtures: ExpertEvent[] = [
	{ id: "evt-01", title: "Photowalk Sài Gòn buổi sớm", date: "2026-11-15T06:30", location: "Bưu điện Thành phố, Quận 1", description: "Cùng đi bộ, chụp ảnh phim và trao đổi cách đo sáng trong ánh sáng sớm.", capacity: 16, registered: 11, host: "Nguyễn Hoàng Nam" },
	{ id: "evt-02", title: "Workshop nhập môn chụp film", date: "2026-11-21T14:00", location: "Mộc Lab, Quận 3", description: "Làm quen với cuộn phim, khẩu độ, tốc độ màn trập và cách gửi film đi tráng.", capacity: 12, registered: 8, host: "Mộc Lab Community" },
];

function readArray<T>(key: string, fallback: T[], valid: (value: unknown) => value is T): T[] {
	try {
		const value: unknown = JSON.parse(sessionStorage.getItem(key) ?? "null");
		return Array.isArray(value) && value.every(valid) ? value : fallback;
	} catch { return fallback; }
}

export const readDemoEvents = () => readArray(eventKey, eventFixtures, (item): item is ExpertEvent => !!item && typeof item === "object" && "title" in item && "date" in item && "capacity" in item);
export function saveDemoEvents(items: ExpertEvent[]) { try { sessionStorage.setItem(eventKey, JSON.stringify(items)); } catch { /* Session storage may be unavailable; page state still works. */ } }
