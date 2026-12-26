export const FORUM_QUERY_MIN = 2;
export const FORUM_QUERY_MAX = 100;
export const FORUM_TITLE_MIN = 10;
export const FORUM_TITLE_MAX = 200;
export const FORUM_CONTENT_MAX = 5000;

/** Thứ tự trên kệ chủ đề; khớp enum ForumTopic của backend. */
export const FORUM_TOPICS = [
	{ value: "FILM_STOCK", label: "Loại phim" },
	{ value: "CAMERA_GEAR", label: "Máy và ống kính" },
	{ value: "SHOOTING_TECHNIQUE", label: "Kỹ thuật chụp" },
	{ value: "DEVELOPING", label: "Tráng phim" },
	{ value: "SCANNING_PRINTING", label: "Scan và in ảnh" },
	{ value: "LAB_SERVICE", label: "Dịch vụ lab" },
	{ value: "OTHER", label: "Chuyện khác" },
] as const;

export type ForumTopic = (typeof FORUM_TOPICS)[number]["value"];

export function parseForumTopic(value: string | null | undefined): ForumTopic | undefined {
	return FORUM_TOPICS.find((topic) => topic.value === value)?.value;
}

export function forumTopicLabel(value: string) {
	return FORUM_TOPICS.find((topic) => topic.value === value)?.label ?? "Chuyện khác";
}

/** Điều người trả lời thường phải hỏi lại, theo từng chủ đề. */
const TOPIC_TIPS: Record<ForumTopic, readonly string[]> = {
	FILM_STOCK: ["Tên phim và ISO bạn đặt trên máy", "Bạn định chụp gì, ánh sáng ra sao", "Phim còn hạn hay đã hết hạn"],
	CAMERA_GEAR: ["Tên máy, ống kính và đời máy nếu biết", "Máy bị gì, từ khi nào, lúc nào thì bị", "Bạn đã thử những cách nào"],
	SHOOTING_TECHNIQUE: ["Máy, ống kính và loại phim đang dùng", "Cách bạn đo sáng", "Khẩu độ và tốc độ nếu còn nhớ"],
	DEVELOPING: ["Loại phim và quy trình: C-41, đen trắng, E-6", "Hóa chất, nhiệt độ và thời gian đã dùng", "Có push hay pull không, mấy stop"],
	SCANNING_PRINTING: ["Lab hoặc máy scan đã dùng", "Ảnh bị gì: ám màu, sọc, bụi hay mờ", "Phim gốc nhìn bằng mắt có bình thường không"],
	LAB_SERVICE: ["Khu vực của bạn", "Khổ phim và quy trình cần tráng", "Bạn cần gấp hay chờ được"],
	OTHER: ["Bạn đang muốn làm gì", "Bạn đã thử hoặc đã tìm hiểu đến đâu"],
};

const GENERAL_TIPS = ["Máy, ống kính và loại phim đang dùng", "Điều bạn mong muốn và điều đang xảy ra", "Những cách bạn đã thử"];

export function forumTips(topic: ForumTopic | undefined) {
	return topic ? TOPIC_TIPS[topic] : GENERAL_TIPS;
}

export type ForumQuestionDraft = { title: string; content: string; topic: ForumTopic | undefined };
export type ForumQuestionField = keyof ForumQuestionDraft;

/** Cùng luật với SaveForumThreadRequest: bỏ khoảng trắng hai đầu rồi mới đếm. */
export function validateForumQuestion(draft: ForumQuestionDraft): Partial<Record<ForumQuestionField, string>> {
	const errors: Partial<Record<ForumQuestionField, string>> = {};
	const title = draft.title.trim();
	if (!draft.topic) errors.topic = "Chọn một chủ đề.";
	if (!title) errors.title = "Viết tiêu đề cho câu hỏi.";
	else if (title.length < FORUM_TITLE_MIN) errors.title = `Tiêu đề cần thêm ${FORUM_TITLE_MIN - title.length} ký tự.`;
	else if (title.length > FORUM_TITLE_MAX) errors.title = `Tiêu đề dài quá ${title.length - FORUM_TITLE_MAX} ký tự.`;
	const content = validateForumContent(draft.content);
	if (content) errors.content = content;
	return errors;
}

/** Dùng chung cho nội dung câu hỏi và câu trả lời. */
export function validateForumContent(content: string) {
	const { length } = content.trim();
	if (!length) return "Nội dung đang trống.";
	if (length > FORUM_CONTENT_MAX) return `Nội dung dài quá ${length - FORUM_CONTENT_MAX} ký tự.`;
	return undefined;
}
