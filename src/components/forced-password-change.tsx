"use client"

import { InlineMessage } from "@/components/shared/feedback/inline-message"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { ChangePasswordForm } from "@/components/user/profile/change-password-form"

export function ForcedPasswordChange() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Đổi mật khẩu lần đầu</CardTitle>
        <CardDescription>
          Bạn cần đặt mật khẩu mới trước khi sử dụng hệ thống.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <InlineMessage tone="info">
          Tài khoản Film Lab của bạn đang dùng mật khẩu tạm được cấp khi hồ sơ được duyệt.
          Vui lòng đặt mật khẩu mới để tiếp tục.
        </InlineMessage>
        <ChangePasswordForm />
      </CardContent>
    </Card>
  )
}
