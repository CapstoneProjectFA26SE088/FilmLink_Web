"use client"

import { AddressFields } from "@/components/shared/address/address-fields"
import type { AddressValue } from "@/lib/address"
import Image from "next/image"
import Link from "next/link"
import { useCallback, useEffect, useRef, useState, type FormEvent, type Ref } from "react"
import { ArrowLeft, Check, Copy, FileText, Upload } from "lucide-react"
import { BrandLogo } from "@/components/shared/brand/brand-logo"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { InlineMessage } from "@/components/shared/feedback/inline-message"
import { LabApplicationStatusBadge } from "@/components/shared/status/status-badge"
import { formatDate, formatFileSize } from "@/lib/format"
import { LAB_DOCUMENT_TYPES } from "@/lib/lab-application"
import styles from "./lab-application-form.module.css"

type Catalog = { id: number; displayName: string }
type Catalogs = { types: Catalog[]; processes: Catalog[]; formats: Catalog[] }
type CatalogStatus = "loading" | "ready" | "error"
type Application = {
	applicationCode: string
	status: string
	labName?: string
	createdAt?: string
	rejectionReason?: string | null
	contactEmail?: string
}
type ApiError = { message?: string }
type Mode = "apply" | "track"
type CopyState = "idle" | "copied" | "failed"

const EMPTY_CATALOGS: Catalogs = { types: [], processes: [], formats: [] }

const STATUS_HINTS: Record<string, string> = {
	PENDING_REVIEW: "Quản trị viên FPT-Film đang xem xét hồ sơ. Kết quả sẽ được gửi tới email liên hệ.",
	AWAITING_INFORMATION: "FPT-Film cần bạn bổ sung thông tin. Hãy kiểm tra email liên hệ đã đăng ký.",
	APPROVED: "FPT-Film đã gửi mật khẩu tạm tới email của chủ lab. Đăng nhập bằng mật khẩu đó rồi đặt mật khẩu mới.",
	REJECTED: "Bạn có thể sửa theo lý do trên và nộp hồ sơ mới.",
}

const STEPS = [
	{ title: "Gửi hồ sơ", description: "Mã hồ sơ hiện ngay trên trang này và được gửi tới email liên hệ." },
	{ title: "FPT-Film xét duyệt", description: "Quản trị viên đối chiếu thông tin lab với tài liệu bạn gửi." },
	{ title: "Nhận tài khoản chủ lab", description: "Khi được duyệt, bạn nhận mật khẩu tạm qua email và đổi lại ở lần đăng nhập đầu." },
	{ title: "Thiết lập và nhận đơn", description: "Thêm gói dịch vụ, giá và giờ mở cửa, rồi bật nhận đơn." },
]

/** Bước hiện tại trong STEPS. Hồ sơ bị từ chối không nằm ở bước nào. */
const STEP_BY_STATUS: Record<string, number> = { PENDING_REVIEW: 1, AWAITING_INFORMATION: 1, APPROVED: 2 }

const MAX_DOCUMENTS = 5
const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024
const DOCUMENT_TYPES = ["application/pdf", "image/jpeg", "image/png"]

function documentProblem(file: File): string | null {
	if (!DOCUMENT_TYPES.includes(file.type)) return "Chỉ nhận PDF, JPG hoặc PNG"
	if (file.size > MAX_DOCUMENT_BYTES) return "Vượt quá 10 MB"
	return null
}

// This only reduces accidental repeat submissions; the API must enforce rate limits and duplicates.
const SUBMIT_COOLDOWN_MS = 60_000
const LAST_SUBMIT_KEY = "filmlink.labApplication.lastSubmit"

type LastSubmit = { at: number }

function readLastSubmit(): LastSubmit | null {
	try {
		const raw = window.localStorage.getItem(LAST_SUBMIT_KEY)
		if (!raw) return null

		const stored: unknown = JSON.parse(raw)
		if (
			typeof stored !== "object" ||
			stored === null ||
			!("at" in stored) ||
			typeof stored.at !== "number" ||
			!Number.isFinite(stored.at)
		) {
			return null
		}

		const lastSubmit = { at: stored.at }
		if (Object.keys(stored).some((key) => key !== "at")) {
			window.localStorage.setItem(LAST_SUBMIT_KEY, JSON.stringify(lastSubmit))
		}
		return lastSubmit
	} catch {
		return null
	}
}

function saveLastSubmit(at: number) {
	try {
		window.localStorage.setItem(LAST_SUBMIT_KEY, JSON.stringify({ at }))
	} catch {
		// Storage can be unavailable (private mode); the server still enforces its own limits.
	}
}

function getCooldownRemaining(lastSubmitAt: number): number {
	const elapsed = Date.now() - lastSubmitAt
	return elapsed >= 0 && elapsed < SUBMIT_COOLDOWN_MS ? SUBMIT_COOLDOWN_MS - elapsed : 0
}

async function json<T>(response: Response): Promise<T> {
	const data = (await response.json().catch(() => ({}))) as T & ApiError
	if (!response.ok) throw new Error(data.message || "Yêu cầu không thành công.")
	return data
}

function errorMessage(reason: unknown, fallback: string) {
	return reason instanceof Error ? reason.message : fallback
}

function CatalogChecks({ name, items, status }: { name: string; items: Catalog[]; status: CatalogStatus }) {
	if (status === "loading") return <p className={styles.hint} role="status">Đang tải danh mục…</p>
	if (status === "error") return <p className={styles.hint}>Chưa tải được danh mục này.</p>
	if (!items.length) return <p className={styles.hint}>Hiện chưa có lựa chọn nào.</p>
	return (
		<div className={styles.chips}>
			{items.map((item) => (
				<label key={item.id}>
					<input type="checkbox" name={name} value={item.id} />
					{item.displayName}
				</label>
			))}
		</div>
	)
}

type ApplicationResultProps = {
	application: Application
	copyState: CopyState
	onCopy: () => void
	resultRef: Ref<HTMLElement>
}

function ApplicationResult({ application, copyState, onCopy, resultRef }: ApplicationResultProps) {
	const hint = STATUS_HINTS[application.status]
	return (
		<section
			ref={resultRef}
			tabIndex={-1}
			className={styles.result}
			aria-labelledby="lab-application-result-title"
		>
			<LabApplicationStatusBadge value={application.status} />
			<h2 id="lab-application-result-title">{application.labName || "Hồ sơ Film Lab"}</h2>
			<dl>
				<div>
					<dt>Mã hồ sơ</dt>
					<dd className={styles.code}>{application.applicationCode}</dd>
				</div>
				{application.createdAt ? (
					<div>
						<dt>Gửi lúc</dt>
						<dd>{formatDate(application.createdAt)}</dd>
					</div>
				) : null}
				{application.rejectionReason ? (
					<div>
						<dt>Lý do từ chối</dt>
						<dd>{application.rejectionReason}</dd>
					</div>
				) : null}
			</dl>
			{hint ? <p>{hint}</p> : null}
			<div className={styles.resultActions}>
				{application.status === "APPROVED" ? (
					<Link href="/login" className={styles.primary}>Đăng nhập</Link>
				) : null}
				<button type="button" className={styles.secondary} onClick={onCopy}>
					<Copy aria-hidden="true" />
					Sao chép mã
				</button>
				<span role="status" className={styles.hint}>
					{copyState === "copied" && "Đã sao chép mã hồ sơ."}
					{copyState === "failed" && "Không sao chép được. Hãy chọn mã và sao chép thủ công."}
				</span>
			</div>
		</section>
	)
}

/** Quy trình sau khi nộp; khi đã có hồ sơ thì đánh dấu bước hiện tại. */
function ProcessCard({ application }: { application: Application | null }) {
	const current = application ? STEP_BY_STATUS[application.status] : undefined
	return (
		<aside className={styles.process} aria-labelledby="lab-application-process">
			<h2 id="lab-application-process">{current !== undefined ? "Tiến trình hồ sơ" : "Từ hồ sơ đến đơn đầu tiên"}</h2>
			<ol>
				{STEPS.map((step, index) => {
					const done = current !== undefined && index < current
					return (
						<li
							key={step.title}
							className={done ? styles.done : index === current ? styles.current : undefined}
							aria-current={index === current ? "step" : undefined}
						>
							<i aria-hidden="true">{done ? <Check /> : index + 1}</i>
							<div>
								<strong>{step.title}</strong>
								<p>{step.description}</p>
							</div>
						</li>
					)
				})}
			</ol>
		</aside>
	)
}

const EMPTY_ADDRESS: AddressValue = { addressLine: "", district: "", province: "" }

export function LabApplicationForm() {
	const [mode, setMode] = useState<Mode>("apply")
	const [address, setAddress] = useState<AddressValue>(EMPTY_ADDRESS)
	const [signedIn, setSignedIn] = useState(false)

	// Google address lookup requires a session; anonymous applicants pick from the lists.
	useEffect(() => {
		fetch("/api/auth/me", { cache: "no-store" })
			.then((response) => setSignedIn(response.ok))
			.catch(() => setSignedIn(false))
	}, [])
	const [selectedFiles, setSelectedFiles] = useState<File[]>([])
	const [catalogs, setCatalogs] = useState<Catalogs>(EMPTY_CATALOGS)
	const [catalogStatus, setCatalogStatus] = useState<CatalogStatus>("loading")
	const [catalogAttempt, setCatalogAttempt] = useState(0)
	const [catalogError, setCatalogError] = useState("")
	const [pending, setPending] = useState(false)
	const [error, setError] = useState("")
	const [result, setResult] = useState<Application | null>(null)
	const [copyState, setCopyState] = useState<CopyState>("idle")
	const [lookupCode, setLookupCode] = useState("")
	const resultRef = useRef<HTMLElement>(null)

	useEffect(() => {
		let cancelled = false
		Promise.all([
			fetch("/api/public/service-types").then(json<Catalog[]>),
			fetch("/api/public/film-processes").then(json<Catalog[]>),
			fetch("/api/public/film-formats").then(json<Catalog[]>),
		])
			.then(([types, processes, formats]) => {
				if (cancelled) return
				setCatalogs({ types, processes, formats })
				setCatalogStatus("ready")
			})
			.catch((reason: unknown) => {
				if (cancelled) return
				setCatalogError(errorMessage(reason, "Không tải được danh mục."))
				setCatalogStatus("error")
			})
		return () => {
			cancelled = true
		}
	}, [catalogAttempt])

	useEffect(() => {
		const element = resultRef.current
		if (!result || !element) return
		const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
		element.focus({ preventScroll: true })
		element.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" })
	}, [result])

	const retryCatalogs = useCallback(() => {
		setCatalogStatus("loading")
		setCatalogError("")
		setCatalogAttempt((value) => value + 1)
	}, [])

	function changeMode(next: Mode) {
		setMode(next)
		setResult(null)
		setError("")
	}

	function showResult(application: Application) {
		setCopyState("idle")
		setResult(application)
	}

	async function copyCode() {
		if (!result) return
		try {
			await navigator.clipboard.writeText(result.applicationCode)
			setCopyState("copied")
		} catch {
			setCopyState("failed")
		}
	}

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault()
		const formElement = event.currentTarget
		setPending(true)
		setError("")
		setResult(null)
		const form = new FormData(formElement)
		// Ghép tệp với loại giấy tờ trước khi lọc, để hai danh sách không lệch thứ tự.
		const documentTypes = form.getAll("documentTypes").map(String)
		const documents = form
			.getAll("documents")
			.map((entry, index) => ({ file: entry as File, type: documentTypes[index] }))
			.filter(({ file }) => file.size > 0)
		if (documents.length < 1 || documents.length > MAX_DOCUMENTS) {
			setError("Vui lòng chọn từ 1 đến 5 tài liệu.")
			setPending(false)
			return
		}
		const invalidDocument = documents.some(({ file }) => documentProblem(file) !== null)
		if (invalidDocument) {
			setError("Mỗi tài liệu phải là PDF, JPG hoặc PNG và không quá 10 MB.")
			setPending(false)
			return
		}
		if (!documents.some(({ type }) => type === "BUSINESS_LICENSE")) {
			setError(`Hãy chọn loại “${LAB_DOCUMENT_TYPES.BUSINESS_LICENSE}” cho ít nhất một tệp.`)
			setPending(false)
			return
		}
		const data = {
			labName: form.get("labName"),
			taxCode: form.get("taxCode"),
			addressLine: address.addressLine,
			district: address.district,
			province: address.province,
			contactEmail: form.get("contactEmail"),
			contactPhone: form.get("contactPhone"),
			serviceTypeIds: form.getAll("serviceTypeIds").map(Number),
			filmProcessIds: form.getAll("filmProcessIds").map(Number),
			filmFormatIds: form.getAll("filmFormatIds").map(Number),
		}
		if (!data.addressLine.trim() || !data.province || !data.district) {
			setError("Vui lòng nhập số nhà, tên đường và chọn Tỉnh/Thành phố, Phường/Xã.")
			setPending(false)
			return
		}
		const missingGroups = [
			!data.serviceTypeIds.length && "loại dịch vụ",
			!data.filmProcessIds.length && "quy trình",
			!data.filmFormatIds.length && "khổ phim",
		].filter(Boolean)
		if (missingGroups.length) {
			setError(`Hãy chọn ít nhất một ${missingGroups.join(", một ")}.`)
			setPending(false)
			return
		}
		const lastSubmit = readLastSubmit()
		const cooldownRemaining = lastSubmit ? getCooldownRemaining(lastSubmit.at) : 0
		if (cooldownRemaining > 0) {
			setError(`Bạn vừa gửi hồ sơ. Vui lòng chờ ${Math.ceil(cooldownRemaining / 1000)} giây trước khi gửi lại.`)
			setPending(false)
			return
		}
		const body = new FormData()
		body.append("data", JSON.stringify(data))
		documents.forEach(({ file, type }) => {
			body.append("documents", file, file.name)
			body.append("documentTypes", type)
		})
		try {
			const created = await json<Application>(await fetch("/api/public/lab-applications", { method: "POST", body }))
			saveLastSubmit(Date.now())
			showResult(created)
			formElement.reset()
			setAddress(EMPTY_ADDRESS)
			setSelectedFiles([])
		} catch (reason) {
			setError(errorMessage(reason, "Không gửi được hồ sơ."))
		} finally {
			setPending(false)
		}
	}

	async function lookup(event: FormEvent<HTMLFormElement>) {
		event.preventDefault()
		setPending(true)
		setError("")
		setResult(null)
		try {
			const response = await fetch(`/api/public/lab-applications/${encodeURIComponent(lookupCode.trim())}`, { cache: "no-store" })
			showResult(await json<Application>(response))
		} catch (reason) {
			setError(errorMessage(reason, "Không tra cứu được hồ sơ."))
		} finally {
			setPending(false)
		}
	}

	const catalogsReady = catalogStatus === "ready"

	const submitted = mode === "apply" && result !== null

	return (
		<Tabs value={mode} onValueChange={(value) => changeMode(value as Mode)} className={styles.page}>
			<header className={styles.cover}>
				<div className={styles.bar}>
					<Link href="/" className={styles.brand} aria-label="FPT-Film, về trang chủ">
						<BrandLogo />
					</Link>
					<Link href="/" className={styles.back}>
						<ArrowLeft aria-hidden="true" /> Trang chủ
					</Link>
				</div>
				<div className={styles.intro}>
					<div>
						<h1>Mở Film Lab của bạn <span>trên FPT-Film</span></h1>
						<p>
							Gửi thông tin lab, dịch vụ bạn nhận làm và tài liệu xác minh. Hồ sơ
							được duyệt là bạn có thể nhận đơn từ người chụp phim.
						</p>
					</div>
					<figure className={styles.print}>
						<span>
							<Image src="/images/home/film-shelf.jpg" alt="Kệ trưng bày phim tại cửa hàng" fill sizes="17rem" loading="eager" />
						</span>
					</figure>
				</div>
				<TabsList className={styles.tabs} aria-label="Chọn thao tác">
					<TabsTrigger value="apply" className={styles.tab}>Nộp hồ sơ</TabsTrigger>
					<TabsTrigger value="track" className={styles.tab}>Tra cứu hồ sơ</TabsTrigger>
				</TabsList>
			</header>

			<main className={styles.body}>
				<div className={styles.main}>
					{/* Giữ form khi chuyển tab để không mất thông tin đang nhập. */}
					<TabsContent value="apply" keepMounted className={styles.panel}>
						{submitted ? null : (
							<form onSubmit={submit}>
								<section className={styles.section}>
									<h2>Thông tin Film Lab</h2>
									<p className={styles.hint}>Tất cả các mục trong hồ sơ đều bắt buộc.</p>
									<div className={styles.fields}>
										<label>Tên Film Lab<Input name="labName" autoComplete="organization" minLength={2} maxLength={150} required /></label>
										<label>
											Mã số thuế
											<Input
												name="taxCode"
												pattern="[0-9]{10}(-[0-9]{3})?"
												title="10 chữ số hoặc 10 chữ số, dấu gạch ngang và 3 chữ số chi nhánh"
												aria-describedby="lab-application-tax-hint"
												required
											/>
											<small id="lab-application-tax-hint">10 chữ số; chi nhánh thêm gạch ngang và 3 chữ số.</small>
										</label>
										<label>
											Email liên hệ
											<Input name="contactEmail" type="email" autoComplete="email" maxLength={255} aria-describedby="lab-application-email-hint" required />
											<small id="lab-application-email-hint">Dùng email chưa có tài khoản FPT-Film. Tài khoản chủ lab sẽ tạo bằng email này.</small>
										</label>
										<label>Số điện thoại<Input name="contactPhone" type="tel" autoComplete="tel" minLength={9} maxLength={15} required /></label>
										<AddressFields
											idPrefix="lab-application-address"
											value={address}
											onChange={setAddress}
											geocoding={signedIn}
											labelClassName=""
											wideClassName={styles.wide}
										/>
									</div>
								</section>

								<section className={styles.section}>
									<h2>Dịch vụ lab nhận làm</h2>
									<p className={styles.hint}>Chọn ít nhất một mục ở mỗi nhóm.</p>
									{catalogStatus === "error" ? (
										<div className={styles.retry}>
											<InlineMessage tone="error" className="flex-1">{catalogError}</InlineMessage>
											<Button type="button" variant="outline" onClick={retryCatalogs}>Thử lại</Button>
										</div>
									) : null}
									<fieldset>
										<legend>Loại dịch vụ</legend>
										<CatalogChecks name="serviceTypeIds" items={catalogs.types} status={catalogStatus} />
									</fieldset>
									<fieldset>
										<legend>Quy trình tráng</legend>
										<CatalogChecks name="filmProcessIds" items={catalogs.processes} status={catalogStatus} />
									</fieldset>
									<fieldset>
										<legend>Khổ phim</legend>
										<CatalogChecks name="filmFormatIds" items={catalogs.formats} status={catalogStatus} />
									</fieldset>
								</section>

								<section className={styles.section}>
									<h2>Tài liệu xác minh</h2>
									<p className={styles.hint}>
										Cần ít nhất một giấy phép kinh doanh. Ảnh chụp phải rõ nét và khớp mã số thuế ở trên.
									</p>
									<label className={styles.upload}>
										<Upload aria-hidden="true" />
										<span>
											<strong>{selectedFiles.length ? "Chọn lại tài liệu" : "Kéo tệp vào đây hoặc bấm để chọn"}</strong>
											<small>1 đến 5 tệp PDF, JPG hoặc PNG, mỗi tệp tối đa 10 MB</small>
										</span>
										<input
											name="documents"
											type="file"
											accept="application/pdf,image/jpeg,image/png"
											multiple
											required
											onChange={(event) => setSelectedFiles(Array.from(event.currentTarget.files ?? []))}
										/>
									</label>
									<div aria-live="polite">
										{selectedFiles.length ? (
											<ul className={styles.files}>
												{selectedFiles.map((file, index) => {
													const problem = documentProblem(file)
													return (
														<li key={`${file.name}-${index}`}>
															<FileText aria-hidden="true" />
															<span>{file.name}</span>
															<small className={problem ? styles.problem : undefined}>{problem ?? formatFileSize(file.size)}</small>
															<select
																name="documentTypes"
																aria-label={`Loại giấy tờ của ${file.name}`}
																defaultValue={index === 0 ? "BUSINESS_LICENSE" : "OTHER"}
															>
																{Object.entries(LAB_DOCUMENT_TYPES).map(([value, label]) => (
																	<option key={value} value={value}>{label}</option>
																))}
															</select>
														</li>
													)
												})}
											</ul>
										) : null}
										{selectedFiles.length > MAX_DOCUMENTS ? (
											<p className={styles.problem}>Bạn đã chọn {selectedFiles.length} tệp, tối đa là {MAX_DOCUMENTS}.</p>
										) : null}
									</div>
								</section>

								<div className={styles.submit}>
									{error && mode === "apply" ? <InlineMessage tone="error">{error}</InlineMessage> : null}
									<button type="submit" className={styles.primary} disabled={pending || !catalogsReady}>
										{pending ? "Đang gửi hồ sơ…" : "Gửi hồ sơ"}
									</button>
								</div>
							</form>
						)}
					</TabsContent>

					<TabsContent value="track" className={styles.panel}>
						<form className={styles.section} onSubmit={lookup}>
							<h2>Tra cứu hồ sơ</h2>
							<p className={styles.hint} id="lab-application-lookup-hint">
								Nhập mã hồ sơ trong email gửi tới bạn sau khi nộp.
							</p>
							<div className={styles.lookup}>
								<Input
									aria-label="Mã hồ sơ"
									aria-describedby="lab-application-lookup-hint"
									value={lookupCode}
									onChange={(event) => setLookupCode(event.target.value)}
									placeholder="Ví dụ: LA2026..."
									autoComplete="off"
									pattern="[A-Za-z0-9]+"
									title="Mã hồ sơ chỉ gồm chữ và số"
									required
								/>
								<button type="submit" className={styles.primary} disabled={pending}>
									{pending ? "Đang tra cứu…" : "Tra cứu"}
								</button>
							</div>
							{error ? <InlineMessage tone="error" className="mt-4">{error}</InlineMessage> : null}
						</form>
					</TabsContent>

					{submitted ? (
						<div className={styles.sent}>
							<h2>Đã gửi hồ sơ</h2>
							<p>Lưu lại mã bên dưới để tra cứu kết quả bất cứ lúc nào.</p>
						</div>
					) : null}
					{result ? (
						<ApplicationResult application={result} copyState={copyState} onCopy={() => void copyCode()} resultRef={resultRef} />
					) : null}
				</div>

				<ProcessCard application={result} />
			</main>
		</Tabs>
	)
}
