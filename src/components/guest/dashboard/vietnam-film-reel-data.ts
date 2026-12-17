// Ảnh Việt Nam cho dải phim trang chủ. Nguồn: Wikimedia Commons, xem public/images/home/CREDITS.md.

export type ReelPhoto = {
	src: string;
	alt: string;
	place: string;
	author: string;
	license: string;
	source: string;
	/** object-position khi ảnh bị cắt vào khung phim. */
	focus?: string;
};

const commons = (file: string) =>
	`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replaceAll(" ", "_"))}`;

export const REEL_PHOTOS = {
	haLong: {
		src: "/images/home/vietnam/ha-long.jpg",
		alt: "Những đảo đá vôi nhô lên giữa mặt nước vịnh Hạ Long",
		place: "Vịnh Hạ Long",
		author: "Thomas Hirsch",
		license: "CC BY-SA 3.0",
		source: commons("Halong Bay in Vietnam.jpg"),
	},
	hoiAn: {
		src: "/images/home/vietnam/hoi-an.jpg",
		alt: "Dãy nhà tường vàng treo đèn lồng ở phố cổ Hội An",
		place: "Phố cổ Hội An",
		author: "Steffen Schmitz",
		license: "CC BY-SA 4.0",
		source: commons("Hội An, Ancient Town, 2020-01 CN-05.jpg"),
	},
	aoDai: {
		src: "/images/home/vietnam/ao-dai.jpg",
		alt: "Cô gái mặc áo dài trắng ngồi bên khung cửa gỗ",
		place: "Áo dài",
		author: "Trần Sơn Hải",
		license: "CC BY 2.0",
		source: commons("AO DAI 23 FEB 2015.jpg"),
		focus: "35% center",
	},
	muCangChai: {
		src: "/images/home/vietnam/mu-cang-chai.jpg",
		alt: "Ruộng bậc thang lúa chín vàng ở Mù Cang Chải",
		place: "Mù Cang Chải",
		author: "Doan Tuan",
		license: "CC0",
		source: commons("Terraces in Che Cu Nha commune, Mu Cang Chai (Unsplash).jpg"),
	},
	trangAn: {
		src: "/images/home/vietnam/trang-an.jpg",
		alt: "Thuyền nhỏ trên dòng sông giữa núi đá vôi Tràng An",
		place: "Tràng An",
		author: "Hòa Nguyễn",
		license: "CC BY 2.0",
		source: commons("Trang An, Ninh Binh (24089563857).jpg"),
	},
	langHuong: {
		src: "/images/home/vietnam/lang-huong.jpg",
		alt: "Những bó chân nhang đỏ xếp hình hoa phơi trên sân ở làng hương",
		place: "Làng hương Quảng Phú Cầu",
		author: "Trantuanviet",
		license: "CC BY-SA 4.0",
		source: commons("Incense in Vietnam.jpg"),
	},
	hue: {
		src: "/images/home/vietnam/hue.jpg",
		alt: "Người đạp xe qua cổng vòm trong Hoàng thành Huế",
		place: "Hoàng thành Huế",
		author: "CEphoto, Uwe Aranas",
		license: "CC BY-SA 3.0",
		source: commons("Hue Vietnam Citadel-of-Huế-21.jpg"),
	},
	phoCo: {
		src: "/images/home/vietnam/pho-co-ha-noi.jpg",
		alt: "Người bán hàng rong và xe máy trên phố cổ Hà Nội",
		place: "Phố cổ Hà Nội",
		author: "Jakub Hałun",
		license: "CC BY 4.0",
		source: commons("Street seller of fingered citrons in Old Town of Hanoi, 20240204 1335 5772.jpg"),
	},
	theHuc: {
		src: "/images/home/vietnam/cau-the-huc.jpg",
		alt: "Nhóm nhạc biểu diễn trên cầu Thê Húc sơn đỏ",
		place: "Cầu Thê Húc",
		author: "Jakub Hałun",
		license: "CC BY 4.0",
		source: commons("Musical group on The Huc Bridge in Hanoi, 20240123 1402 3331.jpg"),
	},
	banGioc: {
		src: "/images/home/vietnam/ban-gioc.jpg",
		alt: "Thác Bản Giốc đổ trắng xóa giữa rừng xanh",
		place: "Thác Bản Giốc",
		author: "kenner116",
		license: "CC BY 2.0",
		source: commons("Ban Gioc - Detian Falls3.jpg"),
	},
	ruongMuoi: {
		src: "/images/home/vietnam/ruong-muoi.jpg",
		alt: "Diêm dân gánh muối trên cánh đồng muối lúc hoàng hôn",
		place: "Đồng muối Ninh Hòa",
		author: "Tycho (shansov.net)",
		license: "CC BY-SA 3.0",
		source: commons("Ninh Hòa salt production - alt.JPG"),
	},
	phongNha: {
		src: "/images/home/vietnam/phong-nha.jpg",
		alt: "Ánh sáng rọi vào lòng hang động Phong Nha – Kẻ Bàng",
		place: "Phong Nha – Kẻ Bàng",
		author: "Tycho (shansov.net)",
		license: "CC BY-SA 3.0",
		source: commons("Phong Nha-Ke Bang cave3.jpg"),
	},
} satisfies Record<string, ReelPhoto>;

type PhotoId = keyof typeof REEL_PHOTOS;

export type ReelPanel = {
	kind: "cover" | "title" | "roll" | "end";
	photos: PhotoId[];
	iso?: number;
	label?: string;
};

export const REEL_PANELS: ReelPanel[] = [
	{ kind: "cover", photos: ["haLong"] },
	{ kind: "title", photos: ["hoiAn", "aoDai"] },
	{ kind: "roll", photos: ["muCangChai", "trangAn"], label: "FILM BY FilmLink" },
	{ kind: "roll", photos: ["langHuong", "hue"], iso: 400 },
	{ kind: "roll", photos: ["phoCo", "theHuc"] },
	{ kind: "roll", photos: ["banGioc", "ruongMuoi"], iso: 400 },
	{ kind: "end", photos: ["phongNha"] },
];
