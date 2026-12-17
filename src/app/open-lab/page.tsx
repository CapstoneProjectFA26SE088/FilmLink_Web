import type { Metadata } from "next"
import { LabApplicationForm } from "@/components/lab-application-form"

export const metadata: Metadata = {
	title: "Mở Film Lab | FilmLink",
	description: "Nộp hồ sơ mở Film Lab trên FilmLink và tra cứu kết quả xét duyệt.",
}

export default function OpenLabPage() { return <LabApplicationForm /> }
