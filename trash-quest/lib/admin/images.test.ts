import assert from "node:assert/strict";
import test from "node:test";
import {
  acceptsGameImageSize, detectGameImage, isGameAssetUploadTarget, isGameImageUrl, maxGameImageBytes,
} from "./images.ts";

test("画像のシグネチャとサイズで受け付ける形式を判定する", () => {
  const bytes = (...values: number[]) => new Uint8Array(values);
  assert.equal(detectGameImage(bytes(71, 73, 70, 56, 57, 97))?.mime, "image/gif");
  assert.equal(detectGameImage(bytes(137, 80, 78, 71, 13, 10, 26, 10))?.mime, "image/png");
  assert.equal(detectGameImage(bytes(255, 216, 255))?.mime, "image/jpeg");
  assert.equal(detectGameImage(bytes(82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80, 86, 80, 56, 76))?.mime, "image/webp");
  assert.equal(detectGameImage(bytes(60, 115, 118, 103)), null);
  assert.equal(detectGameImage(bytes(71, 73, 70)), null);
  assert.equal(acceptsGameImageSize(0), false);
  assert.equal(acceptsGameImageSize(maxGameImageBytes), true);
  assert.equal(acceptsGameImageSize(maxGameImageBytes + 1), false);
});

test("公開画像URLの指定はできても、ローカルから共有Storageにアップロードはできない", () => {
  const remote = "https://example.com";
  assert.ok(isGameImageUrl(`${remote}/sprite.gif`));
  assert.ok(isGameImageUrl("/img/hero.png"));
  assert.ok(isGameImageUrl("http://127.0.0.1:54321/asset.png"));
  for (const url of ["javascript:alert(1)", "//example.com/image.gif", "/\\example.com/a.png", "https://me:secret@example.com/a.png"]) {
    assert.equal(isGameImageUrl(url), false);
  }
  assert.equal(isGameAssetUploadTarget(remote, ["localhost:3000"], false), false);
  assert.equal(isGameAssetUploadTarget(remote, ["internal", "[::1]:3000"], false), false);
  assert.equal(isGameAssetUploadTarget(remote, ["local.example"], true), false);
  assert.equal(isGameAssetUploadTarget("http://127.0.0.1:54321", ["localhost:3000"], true), true);
  assert.equal(isGameAssetUploadTarget(remote, ["deploy.example"], false), true);
});
