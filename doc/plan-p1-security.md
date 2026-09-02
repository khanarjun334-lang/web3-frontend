# 下一步计划 — P1 账户与安全 Mock（纯前端，1 commit = 1 小功能）

> 基于 `doc/frontend-framework-global.md` P1，分支 `feat/mock-p1-security` 从 `checkpoint/pre-mock-supplement` 切出，数据走 `app/mocks/securityMock.ts`，不动后端。

## 总览（8 commits，约 4-5 天）

| Commit | 标题 | 触及文件 | Mock 数据 | 验收 |
|---|---|---|---|---|
| 1 | `chore: 初始化 P1 目录与 Mock` | `app/mocks/securityMock.ts`, `app/stores/mockSecurity.ts` | `kycSteps, twoFA, devices` 假结构 | `npm run test` 通过 |
| 2 | `feat: KYC 页面壳与路由` | `app/pages/kyc.vue`, `app/components/kyc/KycStepper.vue` | 来自 mock 的 `KYC_STATUS` | `/kyc` 三步指示器可切 |
| 3 | `feat: KYC Step1 个人信息` | `KycFormStep1.vue` | `useMockKyc().submitStep1()` 本地 `localStorage` | 校验+保存+下一步 |
| 4 | `feat: KYC Step2 证件上传` | `KycUploadDropzone.vue` | `FileReader` 预览 Mock `verified` | 拖拽/选择/预览 |
| 5 | `feat: KYC Step3 人脸+状态` | `KycFaceMock.vue` | `setTimeout 1s -> verified` | 状态徽章 `LOW/MEDIUM` |
| 6 | `feat: Security 页面壳` | `app/pages/security.vue`, `SecurityNav.vue` | 3 Tab 空壳 | `/security?tab=2fa/devices/phishing` |
| 7 | `feat: 2FA 绑定/解绑` | `TwoFAForm.vue` (复用 `profile/otp` QR) | `otpSetup.barcode` Mock | 扫码+验证码 Mock 闭环 |
| 8 | `feat: API Keys 独立页` | `app/pages/api-keys.vue` 从 `profile.vue:502` 剥离 | `apiKeys` Mock 列表 | 创建/复制/删除 Mock |

> 后续 P1 尾巴（可选 9-10）：`AntiPhishingCode` + `DeviceList` + `i18n zh/en` 补键，单独 commit。

## 执行约定
- 每 commit 前 `npm run lint && npm run test`，push 后你 `hard reset` 可单级回滚
- 样式严格走 `global.css` Token，不引入新依赖
- Mock 仅 `localStorage`，接口签名与 `app/api/profile.ts` 保持一致，切真时改一行

## 是否开始？
- 同意 → 我切 `feat/mock-p1-security` 并执行 Commit 1
- 调整 → 你圈改具体 commit 粒度或顺序
