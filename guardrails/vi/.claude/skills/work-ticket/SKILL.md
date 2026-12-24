---
name: work-ticket
description: Làm trọn một ticket từ yêu cầu đến review, qua OpenSpec và các agent.
disable-model-invocation: true
argument-hint: <mã ticket hoặc mô tả>
---
Ticket: $ARGUMENTS

1. `project-sync` chế độ start. Đọc ticket (qua MCP nếu có, không thì xin người dán nội dung).
2. Yêu cầu chưa đo được, thiếu case lỗi hoặc phân quyền: hỏi và DỪNG. Không tự bịa.
3. Lỗi nhỏ: nêu cách sửa ngắn. Thay đổi lớn: skill `openspec-propose`. Chờ người duyệt.
4. Tạo nhánh. Agent `coder` hoặc `fe-coder` làm theo `tasks.md`.
5. Agent `tester`, rồi agent `reviewer`. Sửa blocker/major; sau 2 vòng vẫn còn thì báo người.
6. `node scripts/verify.mjs` phải exit 0.
7. `project-sync` chế độ end. Báo cáo: file đã sửa, scenario và bằng chứng, kết quả verify, rollback, rủi ro còn lại.

Không push, không archive, không đổi trạng thái ticket khi chưa được đồng ý.
