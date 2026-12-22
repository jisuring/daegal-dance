# 대갈장군 단체 댄스

친구 얼굴을 최대 6명까지 넣고 머리통 색을 고르면, 모두 3D 대갈장군이 되어 무대에 한 줄로 서서 음악에 맞춰 춤춥니다.
사진은 브라우저 안에서만 처리되고 어디에도 올라가지 않습니다.

## 실행하기

```powershell
npm install
npm run dev
```

브라우저에서 http://localhost:3000 을 엽니다.
(Windows PowerShell에서 npm이 막히면 `npm.cmd install`, `npm.cmd run dev`)

## 어디를 고치면 되나요

| 바꾸고 싶은 것 | 파일 |
| --- | --- |
| 3D 캐릭터 모양, 춤 동작, 카메라 | `components/DanceStage3D.tsx` (춤은 `dance()` 안) |
| 제목, 안내 문구, 셔츠 색 | `components/DanceApp.tsx` |
| 얼굴 넣는 화면, 머리통 색 견본 | `components/FaceSetup.tsx` (`HEAD_COLORS`), `components/Cropper.tsx` |
| 화면 색, 글꼴 | `app/globals.css` |
| 무대 배경 이미지 | `public/stage.jpg` |
| 음악과 박자 | `lib/music.ts` |
| 3D를 못 쓰는 브라우저용 2D 캐릭터 | `components/Dancer.tsx` |

## 음악

`public/music/dance.mp3` 를 반복 재생합니다. 지금 곡은 Pixabay의
"Bollywood Funny Music" (ribhavagrawal)입니다. Pixabay 라이선스로 무료로 쓸 수 있습니다.

곡을 바꾸려면 파일을 같은 이름으로 바꿔 넣고, `lib/music.ts` 의 `BPM`(곡 빠르기)과
`TRACK_FIRST_BEAT`(첫 박이 나오는 초)를 새 곡에 맞게 고쳐 주세요. 그래야 춤이 박자에 맞습니다.
mp3 파일이 없으면 직접 만든 8비트 리듬이 대신 나옵니다.

## 친구 사진

`test-faces/` 폴더는 테스트용 사진을 두는 곳이고, 깃허브에 올라가지 않도록 `.gitignore`에 넣어 두었습니다.
친구 얼굴이 인터넷에 공개되지 않게 이 폴더 밖에 사진을 두지 마세요.
