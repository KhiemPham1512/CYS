# Nhạc nền game: nguồn và giấy phép

Các bài trong thư mục này do dự án tự soạn bằng script (`scripts/music/songs.mjs`) và render bằng [spessasynth_core](https://github.com/spessasus/spessasynth_core) (Apache-2.0, chỉ dùng lúc dựng, không đóng gói vào app) với soundfont **GeneralUser GS 2.0.3** của S. Christian Collins, rồi nén mp3 bằng ffmpeg (libmp3lame).

- Giai điệu: tự sáng tác theo phong cách (lofi jazz, V-pop, J-pop, nhạc phim giả tưởng…), không chép giai điệu bài có bản quyền.
- `splash.mp3`: "Jingle Bells" của James Lord Pierpont (1857), phạm vi công cộng; hòa âm và phối khí tự viết.

## Soundfont GeneralUser GS

Nguồn: <https://github.com/mrbumpy409/GeneralUser-GS> (bản 2.0.3, giấy phép v2.0). Trích giấy phép:

> You may use GeneralUser GS without restriction for your own music creation, private or commercial. This SoundFont bank is provided to the community free of charge. Please feel free to use it in your software projects, and to modify the SoundFont bank or its packaging to suit your needs.
>
> GeneralUser GS inherits the usage rights of the samples contained within, all of which allow full use in music production, including the ability to make profit from musical recordings created with GeneralUser GS.

Thông tin thêm: <https://www.schristiancollins.com>

## Dựng lại

1. Tải `GeneralUser-GS.sf2` về `D:/Cache/soundfonts/` (hoặc đặt biến `MUSIC_SF`). Không đưa soundfont vào repo.
2. `node scripts/music/render.mjs [tên bài ...]` (biến `FFMPEG` nếu ffmpeg nằm chỗ khác). WAV trung gian ở `.local-artifacts/tmp/music/`.
