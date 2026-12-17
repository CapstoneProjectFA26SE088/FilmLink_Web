import type { Metadata } from "next"
import { LabApplicationForm } from "@/components/lab-application-form"

export const metadata: Metadata = {
	title: "Mở Film Lab | FPT-Film",
	description: "Nộp hồ sơ mở Film Lab trên FPT-Film và tra cứu kết quả xét duyệt.",
}

export default function OpenLabPage() { return <LabApplicationForm /> }
