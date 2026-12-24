# project-kit

Khung dùng chung để bắt đầu dự án mới với **tiến độ, KB, quyết định và memory nằm trong repo**, dùng được với mọi AI tool. Nền là [OpenSpec](https://github.com/Fission-AI/OpenSpec) (đã thử với bản 1.14.3, 2.0.0 và 2.4.2), thêm một lớp mỏng. English: [README.en.md](README.en.md).

## Gồm gì
| Thành phần | Vai trò |
|---|---|
| `AGENTS.md` | Quy trình bắt đầu/kết thúc phiên cho mọi tool (Claude, Codex, Cursor, Copilot...) |
| `CLAUDE.md` | Trỏ sang `AGENTS.md`, thêm phần riêng cho Claude |
| `openspec/status.md` | **Đọc đầu tiên**: phase, bước đang làm, việc bị chặn, bước tiếp theo, bảng tiến độ |
| `openspec/decisions/` | Sổ quyết định (ADR), mỗi quyết định một file |
| `openspec/kb/` | Knowledge base: kiến trúc, data model, thuật ngữ... (tạo dần, mỗi file < ~300 dòng) |
| `openspec/specs/`, `changes/` | Spec hành vi và đề xuất thay đổi (OpenSpec); `changes/archive/` thay cho CHANGELOG |
| `.claude/skills/project-sync`, `.agents/skills/project-sync` | Skill: nạp context đầu phiên, đồng bộ tiến độ/KB/ADR cuối phiên, kiểm tra KB lệch code |

## Dùng cho dự án mới
Yêu cầu: Node ≥ 22.20 (OpenSpec 2.1 trở lên cài qua npm cần bản này), `npm i -g @fission-ai/openspec`.
```bash
node D:\WORKING\SOURCECODE\project-kit\scripts\init-project.mjs <thư-mục-dự-án> --lang vi
```
- `--lang vi` (mặc định: tiếng Việt, thuật ngữ tiếng Anh) hoặc `--lang en` (toàn tiếng Anh).
- `--tools` (mặc định `claude,codex,cursor,agents`): danh sách tool cho `openspec init`.
- `--with-guardrails`: thêm lớp kiểm soát cho Claude Code (xem bên dưới). Chạy lại script trên dự án đã có kit để thêm sau.
- Script **không ghi đè** file đã có (vd `AGENTS.md` sẵn của dự án); file bị bỏ qua được liệt kê để bạn tự gộp.

Sau đó: điền `openspec/status.md` và phần `context` trong `openspec/config.yaml` (stack, quy ước), rồi bắt đầu làm việc theo `AGENTS.md`.

## Lớp kiểm soát (`--with-guardrails`, tùy chọn)
Nên bật cho dự án có nhiều người, có database hoặc môi trường production. Dự án nhỏ dùng bản gọn là đủ.

| Thành phần | Vai trò |
|---|---|
| `.claude/hooks/`, `.claude/settings.json` | Chặn force push, commit thẳng `main`, đọc/ghi bí mật; hỏi người khi đụng SQL, IIS, xóa đệ quy; nhắc cập nhật `status.md` |
| `scripts/verify.mjs`, `verify.config.json` | Cổng build/test. Script tự dò `.sln` và `package.json`; hãy xem lại các bước. .NET Framework cũ có thể cần đổi sang `msbuild` |
| `.claude/agents/` | `coder`, `fe-coder`, `tester`, `reviewer` |
| `/work-ticket <mã>` | Đi trọn một ticket: yêu cầu → proposal → duyệt → code → test → review → sync |
| `.claude/rules/guardrails.md` | Luật ngắn, Claude tự nạp mỗi phiên |
| `.mcp.example.json` | Mẫu MCP cho Jira và SQL Server. Giữ mục cần dùng rồi đổi tên thành `.mcp.json`. SQL chỉ trỏ vào dev/test, quyền đọc ([hướng dẫn](https://learn.microsoft.com/sql/mcp)) |

Sau khi cài: `node scripts/test-hooks.mjs`, rồi `node scripts/verify.mjs`, rồi mở Claude Code tại gốc dự án.
Hooks chỉ chạy trong Claude Code và chỉ chặn các mẫu lệnh viết sẵn; vẫn cần branch protection và người review.

## Vòng làm việc
1. Đầu phiên: tool đọc `openspec/status.md` (Claude: skill `project-sync` chế độ start).
2. Thay đổi lớn: skill `openspec-propose` → duyệt → `openspec-apply-change`.
3. Cuối bước/phiên: cập nhật `status.md`, KB, ADR (Claude: `project-sync` chế độ end). Xong và đã deploy thì `openspec-archive-change`.
4. Định kỳ: `project-sync` chế độ check để phát hiện KB lệch code.

## Lưu ý
- OpenSpec gửi telemetry ẩn danh theo mặc định. Tắt: `openspec config set telemetry.enabled false`.
- OpenSpec 1.x không còn `project.md`/`AGENTS.md` của bản cũ; bối cảnh dự án nằm trong `openspec/config.yaml`. Dự án đang dùng bản 0.x cần chạy `openspec init` để nâng cấp (xem hướng dẫn của OpenSpec).
- Không tool nào tự động bắt buộc làm đúng quy trình; `AGENTS.md` và skill chỉ là chỉ dẫn. `--with-guardrails` thêm hook nhắc (không ép) cập nhật `status.md`; muốn ép thì thêm kiểm tra trong CI.
- OpenSpec 2.x tạo symlink cho skill, và từ 2.1 mặc định cài skill vào thư mục cá nhân. Script cài vào repo và thay symlink bằng bản sao, để clone trên Windows vẫn dùng được. Hãy commit cả `.claude/` và `.agents/`.
