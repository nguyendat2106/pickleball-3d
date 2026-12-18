# 🏓 pickleball-3d

Game pickleball 3D: **máy tính là màn hình, điện thoại là cây vợt** (đọc cảm biến chuyển động của iPhone qua Wi-Fi).

## Chạy game

Cần [Node.js](https://nodejs.org) 18 trở lên và lệnh `openssl` (macOS có sẵn). Không cần cài thêm gói nào.

```bash
node pickleball.mjs
```

1. Trên máy tính, mở http://localhost:3000. Màn hình sẽ hiện mã QR.
2. Trên iPhone (cùng Wi-Fi), quét mã QR bằng Camera.
3. Safari báo "Kết nối không riêng tư" thì chọn **Hiển thị chi tiết** › **truy cập trang web** (chỉ một lần, vì chứng chỉ HTTPS do máy bạn tự tạo).
4. Bấm **Bắt đầu**, cho phép cảm biến, giữ vợt hướng về máy tính 3 giây để chỉnh hướng.

## Cách chơi

Mặc định là **góc nhìn thứ nhất**: bạn thấy cây vợt trước mặt và bóng bay tới.

- Cầm điện thoại như cầm vợt: màn hình hướng về phía bạn, mặt sau là mặt vợt hướng về máy tính.
- **Xoay** điện thoại trái/phải để đưa vợt sang trái/phải. **Ngả** lên/xuống để nâng/hạ vợt.
- Khi bóng tới gần vợt, vợt trên màn hình **sáng lên**. Lúc đó hãy **vung** để đánh. Vung mạnh thì bóng đi sâu và nhanh, vung nhẹ thì bỏ nhỏ.
- Nhân vật tự chạy gần tới chỗ bóng, nhưng không chạy chính xác: bạn phải với vợt ra để chạm bóng.
- Đấu với máy đến 11 điểm, hơn 2 điểm.
- Phím **R**: đặt lại hướng vợt. **Q**: hiện/ẩn mã QR. **V**: đổi góc nhìn thứ nhất/thứ ba. **M**: tắt tự chạy để tự đi bằng W A S D hoặc phím mũi tên.
- Không có điện thoại: bấm "Vào sân", di chuột để di chuyển vợt, bấm chuột để vung (Shift + bấm = mạnh).

Lưu ý: cảm biến điện thoại chỉ cho biết góc xoay chứ không đo được vị trí chính xác trong không gian, nên vợt di chuyển theo góc xoay/ngả của điện thoại, không theo vị trí bàn tay.

## Vì sao phải chạy server trên máy tính?

Trình duyệt chỉ cho đọc cảm biến chuyển động trên trang HTTPS, và điện thoại cần một nơi trung gian để gửi dữ liệu cho máy tính. `pickleball.mjs` chạy hai server nhỏ: HTTP cho máy tính (cổng 3000) và HTTPS cho điện thoại (cổng 3443). Điện thoại gửi dữ liệu bằng HTTPS POST, máy tính nhận bằng Server-Sent Events. Dữ liệu chỉ đi trong mạng nhà bạn.

## Mã nguồn

- `src/server.mjs`: server, tạo chứng chỉ, chuyển tiếp dữ liệu
- `src/host.html`: game 3D trên máy tính (three.js tải từ CDN)
- `src/phone.html`: trang "cây vợt" trên điện thoại
- `build.mjs`: gộp `src/` thành một file `pickleball.mjs` (chạy `node build.mjs` sau khi sửa)

## Ghi chú

- iPhone không rung được khi chạm bóng.
- Đã kiểm thử bằng trình duyệt giả lập. Ngưỡng nhận cú vung (14 m/s²) có thể cần chỉnh theo cảm giác trên máy thật.
