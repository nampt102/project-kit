# CLAUDE.md

@AGENTS.md

## Riêng cho Claude Code
- **Test:** sau khi code xong, giao agent `tester` viết test theo scenario trong spec.
- **Chạy app thật:** thay đổi thấy được trên màn hình thì mở app bằng `/run`, kiểm bằng `/verify`. Dự án chưa có công thức mở app thì tạo một lần bằng `/run-skill-generator`. Lệnh `/verify` không thay cho `scripts/verify.mjs`.
- **Review trước khi mở PR:** agent `reviewer` trả lời "đủ mọi scenario trong spec chưa"; `/code-review` tìm lỗi trong code. Hai việc riêng, không gộp kết quả.
- Task list của Claude chỉ dùng trong phiên; trạng thái lâu dài ghi vào repo.
