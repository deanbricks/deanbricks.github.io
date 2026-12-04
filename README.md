# 블로그

이 저장소는 옵시디언 플러그인 **GitHub Blog Publisher**가 관리해요. 글은 옵시디언에서 쓰고 플러그인의 "블로그 동기화"로 올려요. `main` 브랜치에 올라오면 GitHub Actions가 빌드해서 GitHub Pages에 배포해요.

플러그인이 덮어쓰는 곳 (여기서 직접 고치면 다음 동기화 때 바뀌어요):

- `src/content/posts/`, `src/content/timeline/`, `src/content/projects/`
- `src/assets/media/`, `src/assets/brand/`, `public/media/`
- `src/site.config.json`, `src/data/planner.json`

그 밖의 파일(디자인, 페이지, 컴포넌트)은 자유롭게 고쳐도 돼요. 단, 플러그인 설정의 "블로그 저장소 준비 / 템플릿 업데이트"를 다시 누르면 템플릿 파일이 플러그인에 들어 있는 버전으로 돌아가요.

로컬에서 보기:

```bash
npm install
```

```bash
npm run dev
```
