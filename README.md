# CÒN THỞ CÒN GỠ

*Tình bạn có thể mất, tiền thuê phải thu.*

Game tiếng Việt cho 1–4 người có tài khoản. Chủ phòng có thể thêm tối đa 3 bot, tổng cộng 2–4 ghế khi bắt đầu. Chỉ có máy chủ được đổ xúc xắc, xáo và rút bài, tính tiền hoặc kết thúc lượt.

## Bạn bè

Trong phòng thử đồ, chọn **Bạn bè**, nhập tên tài khoản rồi bấm **Kết bạn**. Người nhận có thể đồng ý hoặc từ chối. Người gửi có thể thu hồi lời mời. Khi cả hai đã kết bạn, danh sách được lưu theo tài khoản trong SQLite. Để xóa một người khỏi danh sách của cả hai, chọn **Hủy kết bạn** rồi **Xác nhận**.

## Ghép nhanh

Ngay trong phòng thử đồ, chọn nhân vật rồi bấm **Ghép nhanh** để tìm trận trên bàn chữ nhật với bản đồ ngẫu nhiên. Máy chủ đếm 10 giây từ người đầu tiên. Tủ đồ ở sảnh cho phép chọn Nam hoặc Nữ, 8 skin kể cả mẫu gốc, 8 trang phục, 8 kiểu xúc xắc, 5 lựa chọn nhà và 4 phương tiện. Game nhớ bộ đồ theo tài khoản. Mọi người có thể dùng trùng skin và phân biệt nhau bằng màu ghế. Đủ 4 người thì vào trận ngay. Hết thời gian, bot lấp các ghế còn trống. **Hủy tìm** hoặc ngắt kết nối khi đang tìm sẽ trả ghế ngay. Khi trận đã bắt đầu, tải lại trang để trở về ghế như phòng thường.

Chạy `npm run build` rồi `npm run test:quick` để thử ghép trên trình duyệt với máy chủ và tài khoản tạm.

## Ghép mặt

Trong phòng chờ, bấm **Chụp hoặc tải ảnh mặt**. Trình duyệt chỉ tải [MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker/web_js) khi xử lý ảnh. Tệp [mô hình float16 v1](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task) nằm trong `public/models`. Khi ảnh có nhiều mặt, chọn một trong các ảnh nhỏ. Nếu không dò được mặt, dùng ảnh chụp chính diện hoặc kéo và thu phóng trong khung thủ công.

Khi vào phòng hoặc xác nhận đổi ảnh trong phòng chờ, trình duyệt gửi phần mặt đã cắt ở dạng RGBA 96 × 96. Máy chủ giữ ảnh theo ghế trong RAM và chia sẻ với người cùng phòng. Ảnh mất khi gỡ ảnh, xóa ghế hoặc khởi động lại máy chủ. Sau khi nâng cấp từ phiên bản RGB, tải lại trang trước khi ghép ảnh.

## Hình minh họa ô đất

Bàn 2D và 3D cùng dùng [36 hình thu nhỏ](public/art/landmarks.webp) kết xuất bằng Blender. Mỗi hình có vùng riêng 256 × 256 pixel, đánh số từ 0 đến 35 theo hàng ngang. [TileArt.tsx](TileArt.tsx) chọn hình theo bản đồ và số ô. Hình nằm ở cột riêng trên bàn 3D và hàng riêng trên bàn 2D. Khi có quân hoặc nhà 3D chắn lối, bấm ô để xem hình lớn.

Chạy `blender -b --factory-startup --python-exit-code 1 --python blender/tile_art.py` từ thư mục dự án để xuất lại ảnh sau khi chỉnh hình học hoặc màu trong [tile_art.py](blender/tile_art.py). Lệnh này chỉ kết xuất ảnh minh họa, không ghi đè các mô hình bàn cờ.

## Bàn 3D và Blender

Tạo phòng rồi thêm bot nếu muốn chơi một mình.

Mọi ván mới dùng bàn chữ nhật. Máy chủ chọn ngẫu nhiên một trong bốn bản đồ khi bắt đầu ván. Cả phòng dùng chung bố cục 40 ô trong cả 2D và 3D. Kéo ngang trên sân để xoay, nhấp một ô để xem chi tiết. Hướng xoay chỉ áp dụng cho máy của bạn. Trong **Cài đặt**, chọn **Góc mặc định** để đặt lại hướng.

Camera phối cảnh mặc định nghiêng 47° tính từ phương thẳng đứng. Kéo **Góc nhìn** từ 34° đến 52° trong **Cài đặt 3D**. Nhấn **Góc mặc định** để trở về 47°.

**Cài đặt 3D** cho phép chỉnh độ nghiêng, đặt lại camera, chất lượng và hiệu ứng môi trường. Chuyển về **Bàn 2D** khi máy yếu. Bàn 3D tải mô hình GLB khi cần.

Trong Blender chọn **File → Open** và mở [Dalat.blend](blender/Dalat.blend). Nhấn NumPad 0 để xem qua camera và chọn Material Preview để xem màu. Đây là cảnh bố trí mẫu. Nhãn tương tác, chuyển động theo lượt, hiệu ứng môi trường và bảng điều khiển chạy trên web.

### Tạo lại và xuất mô hình

Web đã có sẵn GLB. Để sửa mô hình, lưu bản sao riêng trước khi chạy lại vì lệnh tạo tài nguyên ghi đè các tệp sinh tự động. Sau khi cài thư viện bằng `npm ci`, chạy từ thư mục gốc bằng PowerShell với Blender 5.3.1.

```powershell
$env:BLENDER = 'D:\Blender\blender.exe'
npm run assets
npm run build
```

Lệnh `assets` dùng Blender chạy nền, dựng lại cảnh và tự xuất GLB. Sửa [cấu hình](blender/config.json) hoặc script tương ứng để thay đổi được giữ qua các lần xuất. Không chạy script trong cảnh đang chỉnh sửa vì chúng khởi tạo lại cảnh.

- [layout.ts](layout.ts) và [data.ts](data.ts) sinh 40 tọa độ trong [anchors.json](blender/anchors.json). Web dùng mét và trục Y hướng lên.
- [table.py](blender/table.py) dựng bàn, ô, hai bộ bài và xúc xắc. [figures.py](blender/figures.py) dựng tám chibi với hoạt ảnh Idle.
- [landscape.py](blender/landscape.py) dựng bốn môi trường và ba mẫu nhà mỗi cảnh. Cấp 4 và khách sạn thêm tầng, mái và đèn qua [houseGeometry.ts](houseGeometry.ts). [creatures.py](blender/creatures.py) dựng bướm, chim, đèn lồng, cá voi và rồng. [assemble.py](blender/assemble.py) ghép cảnh Đà Lạt.
- [Manifest](public/models/manifest.json) ghi nguồn, dung lượng, số tam giác và hoạt ảnh từng tệp. Tất cả mô hình được tạo bằng script cho dự án.

Chạy `npm run assets:check` để kiểm tra GLB và tạo lại manifest cùng tọa độ mà không gọi Blender. Chạy `npm test`, `npm run build`, rồi `npm run test:3d` và `npm run test:browser` để kiểm tra giao diện và phòng chơi bằng Edge. Đặt `$env:PREVIEWS='1'` trước khi chạy test 3D để cập nhật ảnh chọn cảnh, sau đó build lại. Kiểm thử kích thước màn hình di động trên máy tính chưa đánh giá được hiệu năng trên điện thoại thật.

### Chuyển động chibi

Chạy `npm run test:3d` để kiểm tra chuyển động trong cảnh thử cục bộ. Game mặc định bật chuyển động trên mọi thiết bị.

[figures.py](blender/figures.py) xuất khớp tay, chân, mắt, miệng, điểm phát nước mắt và hoạt ảnh Idle. [pawnPose.ts](pawnPose.ts) điều khiển chuyển động trên web. [pawnReaction.ts](pawnReaction.ts) nhận diện giao dịch mua đất trước khi xét khoản chi và tách tiền lương khi qua Xuất phát. Phản ứng diễn ra sau khi đến ô đích.

Chạy `node blender/preview.mjs --motion` để kiểm tra tám mô hình và ghi [video WebM](test-results/chibi-motion.webm) cùng [ảnh bốn động tác](test-results/poses.png) bằng Edge. Video dùng cùng bộ điều khiển chuyển động với bàn cờ.

### Xem cận cảnh chibi và nhà

Chạy `node blender/preview.mjs` từ thư mục gốc để xem trực tiếp các GLB đã xuất. Script dùng Playwright và Three.js trên máy, tạo ảnh [8 chibi](test-results/chibis.png) và [12 mẫu nhà](test-results/houses.png). Mỗi cột nhà ứng với một chủ đề, mỗi hàng là một cấp từ 1 đến 3. Góc máy cận cảnh giúp kiểm tra mặt tiền. Dùng phòng có bot để xem góc phối cảnh khi chơi.

Các mô hình do script trong dự án tạo. Phần kiến trúc tham khảo cách chia [khung cửa và vòm](https://github.com/ranjian0/building_tools/blob/master/btools/building/window/window_types.py) và [kiểu mái](https://github.com/ranjian0/building_tools/blob/master/btools/building/roof/roof_types.py) trong Building Tools. Phần mắt tham khảo [MakeHuman MPFB](https://static.makehumancommunity.org/mpfb/docs/characters/bodyparts.html). Chibi dùng các lớp hình học tô màu để giữ được điểm sáng khi xuất GLB. Không cần cài thêm hai tiện ích này.

## Chạy nhanh

Dùng Node.js 24.14 trở lên trong dòng 24 và npm 11. Node có thể in cảnh báo thử nghiệm cho `node:sqlite`. Chạy trong thư mục chứa package.json.

```sh
npm ci
npm run build
npm start
```

Mở http://localhost:3000 để chơi. Một tiến trình phục vụ cả bản dựng trong dist và Socket.IO. Dừng bằng Ctrl+C. Tài khoản được tạo ngay trong game và lưu trong SQLite. Muốn tuỳ chỉnh, sao chép .env.example thành .env trước khi chạy.

Khi phát triển, chạy `npm run server` ở cửa sổ thứ nhất và `npm run dev` ở cửa sổ thứ hai, mở http://localhost:5173. Vite chuyển tiếp /api và /socket.io tới 127.0.0.1 trên PORT. Khởi động lại backend sau khi sửa luật. Chạy lại build sau khi đổi cấu hình frontend.

## Mời bạn

- Một máy dùng 2–4 hồ sơ trình duyệt độc lập. Nhiều cửa sổ ẩn danh có thể dùng chung dữ liệu. Tab kết nối sau với cùng mã phiên sẽ lấy quyền điều khiển từ tab cũ.
- Bốn thiết bị cùng mạng tin cậy dùng bản build và npm start. Xem IPv4 của máy chủ bằng ipconfig. Ví dụ nếu địa chỉ là 192.168.1.20 thì cả chủ phòng cũng mở http://192.168.1.20:3000 để liên kết mời dùng đúng địa chỉ. Cổng TCP 3000 phải truy cập được trong LAN. Không chuyển tiếp cổng ra Internet.
- Đăng ký tên tài khoản (2–18 ký tự) và mật khẩu (8–128 ký tự) hoặc đăng nhập. Tên này xuất hiện công khai trong ván. Chọn nhân vật rồi tạo phòng, vào bằng mã hoặc ghép nhanh ngay tại phòng thử đồ. Nếu tải lại khi đang trong phòng, game tự khôi phục ghế. Tạo phòng rồi gửi liên kết hoặc mã 6 ký tự. Nếu trình duyệt không hỗ trợ sao chép trên HTTP, chọn và sao chép liên kết trong hộp thoại. Bạn có thể đổi màu ghế trước khi bấm Sẵn sàng. Thay đổi lựa chọn sẽ hủy sẵn sàng. Chủ phòng bấm **Thêm bot** ở ghế trống hoặc **Gỡ bot** trước khi bắt đầu. Bot luôn sẵn sàng. Khi chơi lại trong cùng phòng, máy chủ chọn ngẫu nhiên trong ba bản đồ còn lại. Cả phòng dùng chung cảnh. Mỗi người tự chọn nhạc trên thiết bị của mình.
- Sảnh và bốn bản đồ phát các đoạn piano không lời phối từ Für Elise, Sonata Ánh trăng và Ode to Joy của Beethoven. Chạy `python film/beethoven.py` với NumPy, SciPy và FFmpeg để dựng lại nhạc. Nếu trình duyệt chặn, nhạc bắt đầu sau lần tương tác đầu tiên. Có thể chọn nhạc cá nhân trong **Chọn nhạc nền**. Tệp được lưu trong hồ sơ trình duyệt trên thiết bị. Chọn **Piano Beethoven** để quay lại nhạc mặc định.
- Bàn chơi có hình chữ nhật. Mỗi ô hiển thị số thứ tự, tên và giá hoặc quy tắc. Bấm ô để xem chi tiết. Kéo ngang để xoay, lăn chuột hoặc chụm hai ngón để thu phóng từ 100% đến 350%. Khi phóng to, kéo để di chuyển và giữ Shift khi kéo để xoay. Dùng nút đặt lại để về góc ban đầu.
- Chạm ô để xem chi phí và quản lý tài sản. Trên điện thoại dùng Phóng to rồi cuộn bàn.
- Khi kết thúc ván, ba người dẫn đầu đứng trên bục vàng, bạc và đồng. Ván hai người chỉ hiện bục vàng và bạc. Bảng kết quả ghi đủ thứ hạng và tổng tài sản của từng người. Chủ phòng có thể mở lại phòng chờ để chơi tiếp.

- Trong phòng chờ, rèm mở khi nhân vật đã tải. Người đến sau có màn ra mắt riêng. Chọn **Mời bạn** để chép liên kết hoặc **Thêm bot** nếu bạn là chủ phòng.
- Tủ đồ tạo ảnh thu nhỏ từ mô hình 3D. Kéo nhân vật ở khung lớn để xem từ các góc khác nhau. Chế độ 2D dùng hình nhẹ hơn.
- Quân đi 260 mili giây mỗi ô, tối đa 4 giây mỗi lần di chuyển. Bấm bỏ qua nếu muốn kết thúc sớm màn giới thiệu trận dài 6,5 giây.

## Luật và dữ liệu

Xem [luật đầy đủ](RULES.md) hoặc Cách chơi trong game. Vốn mặc định 1.500.000 ₫, mỗi lượt 45 giây. Chủ phòng có thể chọn vốn và giới hạn tổng thời gian ván. Thành tích ván không có bot được ghi vào bảng SQLite `match_scores` cùng giao dịch lưu kết quả. Tin nhắn phòng được giữ tạm trong bộ nhớ. Mua đất để thu tiền thuê, mỗi lần quay lại đất của mình được xây một cấp, bán nhà và thế chấp để trả nợ. Người cuối cùng chưa phá sản thắng. Cơ Hội có 13 lá, Khí Vận có 12 lá. Thẻ ra tù được giữ đến khi sử dụng hoặc bị loại. Sau 4 nhà có thể nâng thành khách sạn khi quay lại. Có thể trao đổi trong lượt. Khi bỏ qua hoặc hết giờ mua, ô vẫn chưa có chủ và lượt mới bắt đầu ngay.

[Thông số](data.ts) bao gồm 40 ô, bảng thuê, giá xây và thẻ. Hai mức thuế là 200 và 100 xu. Không giới hạn vòng. Đừng đổi dữ liệu hoặc luật giữa ván.

## Tài khoản
Mỗi người dùng một tài khoản riêng. Vào màn hình tạo hoặc tham gia phòng để đăng xuất. Khi đang ở phòng chờ, hãy rời phòng trước. Tên tài khoản không phân biệt hoa thường. Máy chủ lưu mật khẩu dưới dạng băm scrypt với salt riêng và cấp cookie HttpOnly có hạn 30 ngày. Cookie đăng nhập và mã nhận ghế có chức năng riêng. Xóa phòng không xóa tài khoản.

Dùng HTTP trên LAN chỉ để thử nghiệm với mật khẩu riêng cho game vì kết nối này không mã hóa dữ liệu truyền đi. Khi sử dụng HTTPS hãy đặt COOKIE_SECURE=1. Ưu tiên cùng nguồn cho trang và máy chủ, nếu tách cổng hãy dùng cùng tên máy và cấu hình CORS_ORIGIN. Giữ tệp SQLite và các bản sao lưu ở nơi riêng tư.

## Cấu hình và phục hồi

| Biến | Mặc định và ý nghĩa |
| --- | --- |
| HOST | 0.0.0.0 lắng nghe trên các giao diện mạng. Dùng 127.0.0.1 nếu chỉ thử trên máy. |
| PORT | 3000 |
| COOKIE_SECURE | 0 khi chạy HTTP cục bộ, 1 cho HTTPS |
| DB_PATH | game.sqlite trong thư mục chạy. Đặt ngoài dist và không đưa lên Git. |
| CORS_ORIGIN | Trống cho cùng nguồn. Khi tách frontend, điền các nguồn được phép cách nhau bằng dấu phẩy, ví dụ http://localhost:5173 |
| VITE_SERVER_URL | Trống dùng cùng nguồn. Khi tách, đặt URL backend có giao thức và cổng rồi build lại. Không đặt bí mật vào biến VITE. |

Máy chủ lưu ảnh chụp phòng, chồng rút và bỏ, hạn chót, mã băm phiên và biên nhận lệnh vào SQLite trong cùng giao dịch trước khi phát trạng thái. Máy khách chỉ nhận dữ liệu công khai, giữ token riêng theo phòng trong localStorage. Đăng nhập đúng tài khoản, mở lại cùng URL trên cùng hồ sơ và cùng nguồn để nhận ghế. Không chia sẻ dữ liệu trình duyệt. Đổi thiết bị hoặc xoá dữ liệu sẽ mất quyền nhận lại ghế.

Khởi động lại với cùng DB_PATH để phục hồi tự động. Máy chủ xử lý lượt quá hạn, mở lượt mới 45 giây và giữ nguyên thời điểm mất mạng đã ghi. Với kết nối bị ngắt do tiến trình dừng đột ngột, thời gian giữ chỗ tính từ lúc phục hồi nếu chưa có mốc ngắt. Sau 120 giây ngoại tuyến, khách bị loại hoặc rời phòng chờ. Chủ phòng rời sẽ chuyển quyền. Phòng bị xóa khi không còn khách sau hạn giữ chỗ. Muốn sao lưu, dừng máy chủ rồi sao chép tệp SQLite cùng các tệp -wal, -shm nếu có. Khôi phục bộ tệp khi máy chủ đang dừng.

## Kiểm tra

```sh
npm run typecheck
npm test
npm run build
npm run test:browser
```

Bài trình duyệt cần bản build cùng nguồn và dùng Edge trên Windows. Với máy khác, chạy `npx playwright install chromium` hoặc đặt BROWSER_CHANNEL cho trình duyệt đã cài. Bài này chạy server riêng trong bộ nhớ, bốn phiên ở 375, 390, 1024 và 1440 px, xúc xắc xác định cho ván phá sản và đồng hồ giả cho ván bỏ cuộc. Ảnh kiểm tra nằm trong test-results. Bài tích hợp Socket.IO dùng SQLite riêng trên đĩa để thử restart.

## Cấu trúc và giới hạn

- main.tsx, Board.tsx, ui.ts, CSS và SVG phụ trách giao diện. shared.ts mô tả dữ liệu. engine.ts chỉ xử lý luật. server.ts quản lý phòng, phiên, thời hạn và giao dịch. Nhật ký giữ 120 dòng gần nhất.
- Một tiến trình, tệp SQLite cục bộ và HTTP cho LAN tin cậy. Chưa kiểm thử tải hoặc vận hành Internet. Chưa có khôi phục mật khẩu, bot, thanh toán hoặc bảng xếp hạng liên ván.
- Tiếp theo nên chơi thử trên bốn thiết bị vật lý để đo thời lượng, điều chỉnh thuế và giá thuê, thử mạng yếu và đo tải trước khi cân nhắc triển khai có HTTPS.

## Triển khai bằng Docker và Railway

Trước khi đẩy `main`, phát hành các tệp thay đổi trong `public/art`, `public/models`, `public/music`, `public/preview` và `public/vistas` vào đúng thư mục tương ứng ở gốc nhánh `gh-pages`. Kiểm tra các URL dưới `VITE_ASSET_BASE` trong Dockerfile trả đúng nội dung và cho phép tải từ tên miền game. Sau khi phát hành, đối chiếu tên tệp JavaScript trong HTML trực tuyến với bản dựng Docker và thử kết nối Socket.IO.

Dùng nhánh main, Dockerfile ở thư mục gốc và một bản chạy duy nhất cho Socket.IO. Gắn ổ dữ liệu riêng tại `/data` trước khi mở đăng ký. SQLite lưu tại `/data/game.sqlite`. Nếu không gắn ổ, thay container có thể làm mất tài khoản và ván chơi. Cần sao lưu ổ định kỳ.

Dùng tên miền HTTPS trỏ đến cổng PORT của dịch vụ. Giao diện, API và Socket.IO cùng tên miền. Giữ `COOKIE_SECURE=1`. Kiểm tra `/api/me` trả HTTP 200, mở trang chủ và thử kết nối phòng từ hai trình duyệt. Với bản thử HTTP chỉ mở trên máy cá nhân, chạy lệnh sau trong thư mục dự án.

```sh
docker build -t con-tho-con-go .
docker run --rm -p 127.0.0.1:38271:3000 -e COOKIE_SECURE=0 -v ty-phu-local:/data con-tho-con-go
```

## Video nền sảnh

Cảnh tranh đất dài 16 giây, lặp ở màn hình đăng nhập, tạo phòng và phòng chờ. Nút tạm dừng điều khiển riêng video. Video Full HD tự phát cả khi chọn bàn 2D hoặc chất lượng thấp.

Bốn nhân vật và phố đèn lồng nằm trong `film/Festival.blend`. Để tạo lại tệp này và các GLB trong `film/assets` từ mã nguồn, chạy `blender -b --factory-startup --python-exit-code 1 -P film/festival.py` bằng Blender 5.3.1. Sao lưu trước nếu đã chỉnh tay. Máy quay, chuyển động, ánh sáng và hiệu ứng mặt nước được dựng trong Three.js ở bước xuất phim.

Chạy `node film/render.mjs preview` để xem các khung hình. Chạy `node film/render.mjs` để dựng lại MP4 và ảnh bìa từ mô hình GLB bằng Three.js và Playwright. Cần FFmpeg có libx264 trong PATH hoặc đặt biến FFMPEG tới tệp thực thi. Video nằm trong public/film và được phục vụ cùng ứng dụng.

### Nhân vật anime

Chạy `blender -b --factory-startup --python-exit-code 1 -P blender/figures.py`, lặp lại lệnh Blender với đuôi `-- male` và `-- female`, sau đó chạy `npm run assets:check` và `node film/render.mjs portraits` để tạo lại mô hình, thông tin GLB và ảnh 2D có nền trong suốt. Bốn nhân vật đầu dùng chung hàm `anime_head` với trailer. Cả tám dùng chung vật liệu trong `pawnStyle.ts`.

### Video nền trong ván

Mỗi map phát một video 1920 × 1080, 24 hình/giây, dài 12 giây, không tiếng. Video dừng khi ẩn tab hoặc tắt hiệu ứng môi trường. Ảnh bìa hiện trong lúc tải. Chạy `node film/maps.mjs preview` để xem ảnh, `node film/maps.mjs` để xuất tất cả hoặc `node film/maps.mjs hoian` để xuất riêng Hội An. Cần Playwright, trình duyệt và FFmpeg như khi xuất trailer. Nguồn vẽ nằm trong `film/worlds.js`.

### Đọc điểm xúc xắc

Trong phần Âm thanh, bật hoặc tắt **Đọc điểm xúc xắc**. Giọng nam tổng hợp Nam Minh đọc tổng hai viên theo âm lượng hiệu ứng. Tệp MP3 từ 2 đến 12 nằm trong `public/voice`. Game phát tệp có sẵn, không gửi dữ liệu người chơi đi tổng hợp giọng. Khi muốn tạo lại tệp bị thiếu, chạy `python film/dice_voice.py` với gói `edge-tts` và kết nối mạng.

## Tủ đồ ở sảnh và phòng chờ

Mở **Tủ đồ** ở màn chọn nhân vật, sảnh hoặc phòng chờ. Chọn Nam hoặc Nữ, skin, trang phục, xúc xắc, nhà và **Phi thuyền** rồi bấm **Lưu tủ đồ**. Tướng ngồi trên máy bay, UFO bạc hà, tên lửa hoặc vịt bay. Bộ đồ cũ mặc định dùng máy bay. Sau khi đổi đồ cần bấm **Sẵn sàng** lại. Máy chủ lưu lựa chọn vào bảng SQLite `wardrobe` theo tài khoản và skin, cùng skin đang mặc trong bảng `equipped_skin`. Kiểu nhà **Theo map** tự đổi theo bản đồ. Bốn kiểu còn lại giữ nguyên kiến trúc đã chọn và dùng màu chủ đất.

Bàn chơi dùng chung một khung WebGL cho các nhân vật 3D ở bốn góc và các quân đang di chuyển. Trên máy của mỗi người, nhân vật của mình ở góc dưới trái. Khi đấu tay đôi, đối thủ ở góc trên phải. Khi có ba người, hai đối thủ ở hai góc trên. Ván bốn người dùng cả bốn góc. Vị trí hiển thị không ảnh hưởng đến màu sở hữu hay thứ tự lượt. Mỗi nhân vật ở góc dùng cùng trang phục, khuôn mặt và hoạt ảnh phản ứng với quân cờ của người chơi. Chế độ 2D dùng ảnh nền trong suốt. Bấm nút ☰ cạnh sân để xem mã phòng, thời gian còn lại, tài sản, nhật ký, phóng to, cài đặt và đầu hàng. Trên màn hình hẹp, nút này nằm cạnh phần thao tác theo lượt. Bảng tên tại mỗi góc hiển thị số dư và số tài sản. Nền vàng đánh dấu lượt hiện tại. Khi xoay bàn, tướng vẫn giữ góc của mình.

Quân nhỏ đi trên từng ô ở cả chế độ 2D và 3D. Khi có quân, tên và giá ô dời vào phía trong. Camera tự bám theo quân rồi trả về góc nhìn đã chọn. Kéo, thu phóng hoặc đặt lại bàn cờ để ngắt theo dõi trong lần di chuyển đó.

Bấm nút **Trò chuyện** hình bong bóng ngay trên sân để nhắn và gửi emoji. Trong ván, chọn người nhận ở mục **Ném tới** rồi bấm một món đồ. Cả phòng cùng thấy hoạt cảnh. Ném đồ chỉ để giải trí, không thay đổi tiền hay lượt chơi.

### Cách đọc bàn cờ

Cả bốn kiểu bàn đều có 40 ô. Vạch màu ở mép ngoài cho biết nhóm đất. Khung màu quanh tên và giá cho biết ai sở hữu ô đó. Ô vàng đánh dấu vị trí người đang tới lượt. Giá 200K tương ứng 200.000 ₫. Chạm tên hoặc hình minh họa để xem chi tiết, hoặc chọn **☰ → Phóng to** trên màn hình nhỏ.

Mặt bàn 2D và 3D dùng chung bản vẽ trong `boardPaint.ts`. Bàn chữ nhật dùng `StreetTrack.tsx` để chiếu chữ theo góc máy, các bàn khác dùng `plotLayout.ts`. Mỗi chủ đề Đà Lạt, Hội An, Vũ trụ và Đảo Rồng đều dùng được với cả năm hình dạng.

### Phân cảnh vào ván

Khi chủ phòng bấm **Bắt đầu**, trò chơi giới thiệu bản đồ, các nhân vật và người đi trước. Bấm **Bỏ qua** hoặc phím **Esc** để vào bàn ngay trên máy của mình. Nếu người đi trước đã lắc xúc xắc, cả phòng sẽ chuyển sang theo dõi lượt đó. Khi tải lại trang giữa ván, trò chơi vào thẳng bàn.

Máy chủ dành 5,2 giây cho phần mở màn trước khi đếm giờ ván và lượt đầu. Bot cũng chờ hết khoảng này. Máy chơi 3D dùng camera của bàn cờ, máy chơi 2D dùng chuyển động thu phóng.
