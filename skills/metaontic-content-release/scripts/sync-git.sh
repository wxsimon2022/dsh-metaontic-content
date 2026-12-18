#!/bin/sh
# 在 npm 官方源核验通过之后调用。参数来自发版时记录的提交和 npm 版本。
set -eu
sha=${1:?需要完整发版提交 SHA}
version=${2:?需要已核验的 npm 版本}
fail() { echo "$1" >&2; exit 1; }
[ "$(git rev-parse --verify --end-of-options "$sha^{commit}")" = "$sha" ] || fail '提交 SHA 无效'
git show "$sha:package.json" | node -e '
  const pkg = JSON.parse(require("node:fs").readFileSync(0, "utf8"))
  if (pkg.name !== "dsh-metaontic-content" || pkg.version !== process.argv[1] ||
      !/^\d+\.\d{1,2}\.\d{1,2}$/.test(pkg.version)) process.exit(1)
' "$version" || fail '发版提交与 npm 包名或版本不一致'
tag="v$version"
ref="refs/tags/$tag"
if git show-ref --verify --quiet "$ref"; then
  [ "$(git rev-parse "$ref^{commit}")" = "$sha" ] || fail '本地同名标签指向不同提交'
fi
git fetch --no-tags origin refs/heads/master
master=$(git rev-parse FETCH_HEAD)
remote_tag() {
  refs=$(git ls-remote origin "$ref" "$ref^{}") || return 1
  printf '%s\n' "$refs" | awk -v ref="$ref" '$2==ref {a=$1} $2==ref"^{}" {b=$1} END {print b ? b : a}'
}
existing=$(remote_tag)
[ -z "$existing" ] || [ "$existing" = "$sha" ] || fail '远端同名标签冲突，停止推送'
set --
if ! git merge-base --is-ancestor "$sha" "$master"; then
  git merge-base --is-ancestor "$master" "$sha" || fail '远端 master 已分叉，停止推送'
  set -- "$sha:refs/heads/master"
fi
if [ -z "$existing" ]; then
  if ! git show-ref --verify --quiet "$ref"; then
    git tag -a "$tag" "$sha" -m "Release $tag"
  fi
  set -- "$@" "$ref:$ref"
fi
if [ "$#" -gt 0 ]; then git push --atomic origin "$@"; fi
git fetch --no-tags origin refs/heads/master
git merge-base --is-ancestor "$sha" FETCH_HEAD || fail '远端 master 缺少发版提交'
verified=$(remote_tag)
[ "$verified" = "$sha" ] || fail '远端标签核验失败'
printf '已核验 origin/master 和 %s 对应发版提交 %s\n' "$tag" "$sha"
