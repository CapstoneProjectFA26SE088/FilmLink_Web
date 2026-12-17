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
	choNoi: {
		src: "/images/home/vietnam/cho-noi.jpg",
		alt: "Người phụ nữ đội nón lá chèo thuyền chở đầy bắp cải trên chợ nổi",
		place: "Chợ nổi Cái Răng",
		author: "Vyacheslav Argenberg",
		license: "CC BY 4.0",
		source: commons("Can Tho, Vietnam, Floating Market, Sale.jpg"),
	},
	nonLa: {
		src: "/images/home/vietnam/non-la.jpg",
		alt: "Cô gái Cần Thơ mặc áo dài trắng, đội nón lá, cầm bông sen",
		place: "Áo dài, nón lá",
		author: "Hisu Lee",
		license: "CC0",
		source: commons("Jeune vietnamienne à Cần Thơ.jpg"),
		focus: "center 35%",
	},
	hoaSung: {
		src: "/images/home/vietnam/hoa-sung.jpg",
		alt: "Thuyền nhỏ chở đầy hoa súng giữa mặt nước phủ lá",
		place: "Mùa hoa súng",
		author: "Quangpraha",
		license: "CC0",
		source: commons("Collecting lotus flowers, Vietnam.jpg"),
		focus: "center 62%",
	},
	roiNuoc: {
		src: "/images/home/vietnam/mua-roi-nuoc.jpg",
		alt: "Hàng rối gỗ sơn màu đứng trên mặt nước trong vở múa rối nước",
		place: "Múa rối nước",
		author: "Dennis G. Jarvis",
		license: "CC BY-SA 2.0",
		source: commons("Water Puppets in Hanoi, Vietnam (3486645827).jpg"),
	},
	ongDo: {
		src: "/images/home/vietnam/ong-do.jpg",
		alt: "Ông đồ viết chữ lên giấy đỏ bên vỉa hè Hà Nội ngày giáp Tết",
		place: "Ông đồ ngày Tết",
		author: "Chen Wu",
		license: "CC BY 2.0",
		source: commons("Tết Hà Nội 2009.jpg"),
		focus: "center 70%",
	},
	caPhe: {
		src: "/images/home/vietnam/ca-phe-phin.jpg",
		alt: "Ly cà phê sữa đang nhỏ giọt dưới phin nhôm",
		place: "Cà phê phin",
		author: "Phương Huy",
		license: "CC0",
		source: commons("Cafe Đảo cá Koi ng10th9n2022 (ly cà phê sữa nóng) (5).jpg"),
	},
	gom: {
		src: "/images/home/vietnam/gom-bat-trang.jpg",
		alt: "Người đàn ông đẩy xe thồ chất đầy bình gốm ở Bát Tràng",
		place: "Gốm Bát Tràng",
		author: "Steven C. Price",
		license: "CC BY-SA 4.0",
		source: commons("Bat-Trang-Ceramic-Village16.jpg"),
	},
	banhChung: {
		src: "/images/home/vietnam/banh-chung.jpg",
		alt: "Hai chiếc bánh chưng gói lá dong buộc lạt trắng",
		place: "Bánh chưng",
		author: "Viethavvh",
		license: "Phạm vi công cộng",
		source: commons("Banh chung vuong.jpg"),
		focus: "center 55%",
	},
	choBacHa: {
		src: "/images/home/vietnam/cho-bac-ha.jpg",
		alt: "Phụ nữ mặc váy áo thổ cẩm ngồi họp chợ ở Bắc Hà",
		place: "Chợ phiên Bắc Hà",
		author: "Peter Olshevsky",
		license: "CC BY-SA 4.0",
		source: commons("Bac Ha market day, Vietnam.jpg"),
	},
	muiNe: {
		src: "/images/home/vietnam/mui-ne.jpg",
		alt: "Người gánh hàng đi trên đồi cát vàng Mũi Né",
		place: "Đồi cát Mũi Né",
		author: "Vyacheslav Argenberg",
		license: "CC BY 4.0",
		source: commons("Vietnam, Mui Ne sand dunes.jpg"),
	},
	fansipan: {
		src: "/images/home/vietnam/fansipan.jpg",
		alt: "Quần thể chùa trên đỉnh Fansipan giữa biển mây",
		place: "Biển mây Fansipan",
		author: "Vivu Vietnam",
		license: "CC BY-SA 4.0",
		source: commons("Fansipan summit pagoda stupa sea of clouds aerial view Sa Pa Vietnam.jpg"),
	},
	phuQuoc: {
		src: "/images/home/vietnam/phu-quoc.jpg",
		alt: "Hàng dừa bên bờ biển Phú Quốc lúc mặt trời lặn",
		place: "Hoàng hôn Phú Quốc",
		author: "Elmschrat",
		license: "CC0",
		source: commons("1 Phu Quoc sunset.jpg"),
		focus: "center 35%",
	},
	hoBaBe: {
		src: "/images/home/vietnam/ho-ba-be.jpg",
		alt: "Thuyền chở khách trên hồ Ba Bể dưới chân núi đá vôi",
		place: "Hồ Ba Bể",
		author: "Adam Jones",
		license: "CC BY-SA 2.0",
		source: commons("Scene at Ba Be Lake - Ba Be - Vietnam - 02 (48096781746).jpg"),
		focus: "center 70%",
	},
	lanHa: {
		src: "/images/home/vietnam/lan-ha.jpg",
		alt: "Vịnh Lan Hạ nhìn từ trên cao với làng chài nổi giữa các đảo đá",
		place: "Vịnh Lan Hạ",
		author: "Saaremees",
		license: "CC BY-SA 4.0",
		source: commons("Lan Ha Bay-Cat Ba Vietnam-Andres Larin.jpg"),
		focus: "center 70%",
	},
	nhoQue: {
		src: "/images/home/vietnam/nho-que.jpg",
		alt: "Dòng Nho Quế xanh ngọc chảy giữa hẻm vực Mã Pí Lèng",
		place: "Sông Nho Quế",
		author: "MapStaringEnthusiast",
		license: "CC BY-SA 4.0",
		source: commons("MaPiLeng,HaGiang,Vietnam.jpg"),
		focus: "center 60%",
	},
	haiVan: {
		src: "/images/home/vietnam/hai-van.jpg",
		alt: "Con đường uốn lượn trong sương trên đèo Hải Vân",
		place: "Đèo Hải Vân",
		author: "Vyacheslav Argenberg",
		license: "CC BY 4.0",
		source: commons("Hai Van Pass, Vietnam, View northwards.jpg"),
	},
} satisfies Record<string, ReelPhoto>;

type PhotoId = keyof typeof REEL_PHOTOS;

/** Khổ khung như phim 35mm thật: nửa khung, một khung 3:2, toàn cảnh. Cùng chiều cao. */
export type FrameFormat = "half" | "full" | "wide";

/** Thứ tự khung trên cuộn phim. */
export const REEL_FRAMES: { id: PhotoId; format: FrameFormat }[] = [
	{ id: "choNoi", format: "full" },
	{ id: "nonLa", format: "half" },
	{ id: "hoaSung", format: "wide" },
	{ id: "roiNuoc", format: "full" },
	{ id: "ongDo", format: "half" },
	{ id: "hoiAn", format: "full" },
	{ id: "muCangChai", format: "wide" },
	{ id: "caPhe", format: "half" },
	{ id: "gom", format: "full" },
	{ id: "lanHa", format: "full" },
	{ id: "banhChung", format: "half" },
	{ id: "choBacHa", format: "full" },
	{ id: "haLong", format: "wide" },
	{ id: "theHuc", format: "full" },
	{ id: "haiVan", format: "full" },
	{ id: "nhoQue", format: "half" },
	{ id: "ruongMuoi", format: "wide" },
	{ id: "phoCo", format: "full" },
	{ id: "aoDai", format: "half" },
	{ id: "trangAn", format: "full" },
	{ id: "banGioc", format: "full" },
	{ id: "phongNha", format: "full" },
	{ id: "hoBaBe", format: "full" },
];
