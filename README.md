# project-kit

Khung dùng chung để làm việc với AI trong repo: **tiến độ, kiến thức, quyết định nằm trong repo**, và "xong" phải có bằng chứng. Nền là [OpenSpec](https://github.com/Fission-AI/OpenSpec), kit chỉ thêm một lớp mỏng. English: [README.en.md](README.en.md). Thay đổi giữa các bản: [CHANGELOG.md](CHANGELOG.md).

## Mỗi khâu một thứ
| Khâu | Dùng gì |
|---|---|
| Bắt đầu phiên | `AGENTS.md` (một trang) và `openspec/status.md` |
| Làm rõ yêu cầu | OpenSpec `explore`, `propose`; chờ duyệt rồi mới code |
| Code | Theo change đã duyệt, thay đổi nhỏ nhất |
| Test | Agent `tester`: kết quả mong đợi lấy từ spec, chỉ test phần đang sửa |
| Sửa bug | Skill `fix-bug`: tái hiện được rồi mới sửa |
| Cổng "xong" | `scripts/verify.mjs`, và Stop hook nhắc khi code đổi mà verify chưa xanh |
| Chạy app thật | `/run`, `/verify`, `/run-skill-generator` có sẵn của Claude Code |
| Review | Agent `reviewer`: đủ scenario trong spec chưa. `/code-review` có sẵn: lỗi trong code |
| Mở PR | Mẫu PR: đã chạy gì, chưa kiểm gì, quay lui thế nào |
| Lệnh nguy hiểm | `guard.mjs`: chặn, hoặc hỏi người |
| Kết thúc phiên | Skill `project-sync`: tiến độ, KB, ADR; lỗi lặp lần hai thì thành kiểm tra tự động |
| Nâng kit | `scripts/update-project.mjs` |

## Cài vào dự án
Cần Node ≥ 22.20, Git, `npm i -g @fission-ai/openspec@2.4.2`, và Claude Code từ 2.1.295 để guard hỏng thì chặn thay vì cho qua.
```bash
node D:\WORKING\SOURCECODE\project-kit\scripts\init-project.mjs <thư-mục-dự-án> --lang vi
```
- `--lang vi` (mặc định) hoặc `en`. `--tools` là danh sách tool cho `openspec init`, mặc định `claude,codex,cursor,agents`.
- File có sẵn của dự án **không bị ghi đè**; bản của kit nằm cạnh với đuôi `.kit-new` để bạn gộp. `.claude/settings.json` được gộp tự động, `.gitignore` có sẵn thì giữ nguyên.

Sau đó, trong dự án:
1. Điền `openspec/status.md` và phần `context` trong `openspec/config.yaml`.
2. Xem lại các bước trong `scripts/verify.config.json` (script tự dò `.sln` và `package.json`).
3. Chạy `node scripts/check-hooks.mjs`, rồi `node scripts/verify.mjs`.
4. Commit cả `.claude/`, `.agents/` và `.project-kit.json`, rồi mở Claude Code tại gốc dự án.

## Nâng dự án lên bản mới
```bash
node scripts/update-project.mjs <thư-mục-dự-án>            # chỉ xem, không đổi gì
node scripts/update-project.mjs <thư-mục-dự-án> --apply    # ghi
```
File chưa ai sửa thì thay bản mới; file dự án đã sửa thì giữ nguyên và có thêm `<file>.kit-new`. Nâng được từ v1 và v2.

## Cổng verify
| Kết quả | Exit | Nghĩa |
|---|---|---|
| `PASS (12 tests ran)` | 0 | Mọi bước xanh |
| `PASS (NO TESTS RAN…)` | 0 | Build được, nghiệp vụ **chưa** được chứng minh |
| `FAIL` | 1 | Có bước đỏ |
| `NOT CONFIGURED` | 2 | Chưa khai báo bước nào |
| `CANNOT CHECK` | 3 | Máy thiếu công cụ hoặc package |

- Mỗi bước: `{ "name", "run", "cwd", "minTests" }`. Có project test rồi thì đặt `minTests: 1`, để lần chạy không có test nào bị tính là đỏ.
- Bước đang đỏ mà nhóm chấp nhận: ghi tên vào `knownRed`. Chỉ người sửa danh sách này.
- .NET Framework cũ có thể cần đổi `dotnet build` sang `msbuild`.
- Dự án chưa có test: bắt đầu từ build. Không viết bù test cho code cũ; `tester` tạo project test đầu tiên ở lần sửa bug hoặc thêm logic đầu tiên.

## Giới hạn
- Hook chỉ chạy trong Claude Code và chỉ nhận ra các mẫu lệnh viết sẵn. Vẫn cần branch protection và người review.
- Stop hook nhắc, không ép tuyệt đối: Claude vẫn dừng được sau khi nói rõ là chưa kiểm.
- Ở chế độ bypass permissions không có ai để hỏi, nên việc cần hỏi sẽ bị chặn.
- OpenSpec gửi telemetry ẩn danh theo mặc định. Tắt: `openspec config set telemetry.enabled false`.

## Sửa kit
`node scripts/test-kit.mjs` thử cài mới và nâng cấp trong thư mục tạm. Đổi nội dung kit thì tăng `version` trong `package.json` và ghi CHANGELOG.

Ý tưởng chắt lọc và viết lại từ [OpenSpec](https://github.com/Fission-AI/OpenSpec), [mattpocock/skills](https://github.com/mattpocock/skills) và [pstack-claude](https://github.com/michael-denyer/pstack-claude).
