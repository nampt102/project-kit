# Changelog

## 3.0.0-beta.1 (24/12/2026)

Ưu tiên Claude Code. Cổng cho Cursor, Codex và CI để giai đoạn sau; các tool này vẫn đọc được `AGENTS.md` và skill như trước.

### Thêm
- **Stop hook** (`check-done.mjs`): code đã đổi mà `verify` chưa xanh trên đúng bản code đó thì Claude chưa được dừng êm. Mỗi trạng thái chỉ chặn một lần, tối đa 3 lần liên tiếp; Claude luôn có thể dừng và nói rõ "chưa kiểm".
- **`verify` nói thật hơn:** đếm số test đã chạy, ghi `NO TESTS RAN` khi không có test; `minTests` làm bước test đỏ nếu chạy ít hơn mức đó; máy thiếu công cụ hoặc không tải được package thì ra `CANNOT CHECK`, không tính là xanh.
- **Skill `fix-bug`:** tái hiện được lỗi rồi mới sửa.
- **Lệnh `update-project.mjs`:** cho xem khác biệt trước, `--apply` mới ghi. Không ghi đè file dự án đã sửa. Nâng được cả bản cài v1 và v2.
- Mẫu PR ngắn: đã chạy gì, chưa kiểm gì, quay lui thế nào.
- `project-sync`: lỗi lặp lại lần thứ hai thì đề xuất một kiểm tra tự động, không viết thêm luật.

### Sửa
- Guard v2 **chặn nhầm code đăng nhập bình thường** như `user.Password = model.Password;`. Nay chỉ chặn mật khẩu nằm trong chuỗi kết nối.
- Guard v2 bỏ sót: `rm --recursive`, `Remove-Item -r`, `ri`, `rd /s`, `del /s`, `find -delete`, `git restore .`, `git checkout -- .`, `git push origin +nhánh`.
- Guard v2 báo nhầm khi commit message hoặc lệnh tìm kiếm có chữ như `drop table`.
- Xóa `bin`, `obj`, `node_modules` không còn bị hỏi. Sửa hook, `settings.json` hoặc cổng verify thì phải hỏi người.
- Guard lỗi hoặc quá giờ thì chặn, không cho qua (cần Claude Code từ 2.1.295).

### Gộp và bỏ
- Lớp kiểm soát luôn được cài, bỏ cờ `--with-guardrails`. `guardrails.md` gộp vào `AGENTS.md`, còn một trang.
- Ba guard gộp thành một `guard.mjs`. Nhắc cập nhật `status.md` gộp vào Stop hook.
- Bỏ agent `coder`, `fe-coder`, lệnh `/work-ticket`, file `.mcp.example.json`.
- `reviewer` chỉ còn đối chiếu với spec; tìm lỗi code dùng `/code-review` có sẵn của Claude Code.
- `status.md` còn một dòng cho mỗi change, bớt xung đột khi nhiều người cùng sửa.
- `test-hooks.mjs` đổi tên thành `check-hooks.mjs`, vì `node --test` đếm nhầm nó là test của dự án.

### Nâng từ v2
1. `node scripts/update-project.mjs <dự-án>` để xem trước, rồi thêm `--apply`.
2. File nào dự án đã sửa thì giữ nguyên; bản mới nằm cạnh với đuôi `.kit-new`. Gộp xong thì xóa file đó.

### Chưa thử
Windows và PowerShell thật, một phiên Claude Code thật, `openspec` thật (mới thử với bản giả lập), dự án có DevExpress.

## 2.0.0
Lớp kiểm soát tùy chọn (`--with-guardrails`): hook, quyền, agent, `verify.mjs`, `/work-ticket`.

## 1.0.0
Bản đầu: `AGENTS.md`, `status.md`, KB, ADR, skill `project-sync`, script cài.
