# Long Ngọc · rồng hộ vệ Đảo Rồng

Mở index.html sau khi giải nén để kéo so sánh. Các tệp before và after dùng cùng máy ảnh cho từng góc, cùng 3 đèn diện tích, Cycles, AgX, khung đầu. Ảnh web dùng Three.js của dự án, bộ đèn và đầu ra màu flat của game. game.png và mobile.png là ảnh thật từ bản dựng cục bộ chạy trên Edge với SwiftShader. Ảnh mobile mô phỏng khung 390 px, chưa đo FPS hay bộ nhớ trên điện thoại thật.

## Tạo hình

Mẫu minh họa có dáng uốn dài, bờm vuốt ngược và sừng sáng phân nhánh. Bản cũ ghép các khối tròn, râu gãy, chân thiếu ngón, một vật liệu bóng cho cả mắt lẫn da. Không thấy cháy sáng toàn cảnh. Bóng phản chiếu lặp lại làm các đốt càng rõ. Bản mới dùng mặt cắt liên tục cho thân, hàm và sống mũi riêng, chân gập có ngón và móng, mào xanh ngọc cùng các điểm nhấn vàng ngà. Mắt và ngọc bóng hơn bờm. Không đổi đèn chung của game. Các phần như bờm, sừng và răng vẫn là các khối giao nhau có chủ ý, không dùng để in 3D.

## Nguồn và kiểm tra

- guardian.blend chứa mesh, rig, animation, ảnh đóng gói và studio F12. Dùng Material Preview để xem màu. original chứa nguồn và GLB trước thay đổi. Không chạy lại script gốc từ thư mục sao lưu.
- build.py dựng hình. finish.py bake họa tiết theo UV trực tiếp vào JadeScales.png (sRGB) và JadeORM.png (dữ liệu tuyến tính, G độ nhám, R = 1, B = 0). Các phần còn lại dùng màu đỉnh và PBR. Không dùng shader độc quyền Blender, không bake giả chi tiết từ high-poly. Hai PNG nhúng trùng byte với ảnh rời. Cảnh báo sampler của exporter đã được kiểm tra, cả hai ảnh dùng chung một sampler tuyến tính với mipmap.
- Chuyển từ 11 phần chuyển động độc lập sang 12 xương với tối đa 2 trọng số mỗi đỉnh. Giữ đường bay của game và cùng thời lượng clip Scene. Chuyển động uốn thân được dựng lại, không sao chép từng keyframe. web.json ghi số liệu khi giải mã, phát và lấy mẫu đầu vòng, giữa chuyển động, cuối vòng. qa.json là kiểm tra profile game trên nguồn. Cảnh báo duy nhất là gốc không chạm mặt đất vì đây là vật thể bay.
- Đã kiểm tra GLB nhập lại trong Blender và Three.js, 4 lượt vẽ riêng cho rồng, 20.080 tam giác, 1.078.124 byte. Hình học và texture nặng hơn bản cũ. Chưa chứng minh tăng FPS. Trên điện thoại chi tiết nhỏ khó đọc. Không đổi tỷ lệ hay quỹ đạo để giữ khoảng hở. 39/39 kiểm thử và bài WebGL đạt. Ảnh các góc không chứng minh mọi khung chuyển động không giao nhau.
- Bộ công cụ EL4CTEO/blender-skills tại 164b01d081a3a45920402b527c0dddb4b02a3b14, chỉ cài blender-core, blender-stylized-npr và blender-asset-qa. Tham khảo quy trình calebrisc/blender-modeler tại c8f245982108e2627972768d4311cbe172b58137. Không tải mô hình hay texture của bên thứ ba.

## Tái tạo trong dự án

Chạy từ D:/Monopoly_game với Blender 5.3.1. Lệnh build bên dưới ghi lại bản nguồn và GLB trong thư mục này. Thêm -- --publish vào cuối lệnh build để chép GLB sang public/models. Không cần dựng lại các cảnh khác.

~~~powershell
& D:/Blender/blender.exe -b --factory-startup --python-exit-code 1 -P blender/guardian/build.py
& D:/Blender/blender.exe -b --factory-startup --python-exit-code 1 -P blender/guardian/review.py -- before
& D:/Blender/blender.exe -b --factory-startup --python-exit-code 1 -P blender/guardian/review.py -- after
npm.cmd run assets:check
npm.cmd test
npm.cmd run build
npm.cmd run test:3d
node blender/guardian/web.mjs
~~~

Bản web dùng SkeletonUtils.clone cho rồng. Bài test quỹ đạo chạy trong Node chỉ đọc hình học, bỏ qua giải mã ảnh. web.mjs kiểm tra ảnh thật. Các lệnh npm và web.mjs cần dự án cùng thư viện. Bản lưu cục bộ chưa đồng bộ GitHub Pages hoặc Railway. Khi phát hành cần cập nhật cả models/guardian.glb trên nguồn tĩnh và mã web hỗ trợ rig.
