# WELC Academy — Owner guide · 원장 가이드

[English](#english) · [한국어](#한국어)

Button and menu names below are exactly as they appear in the app. The app's
language can be switched with the toggle at the top of every page.

---

## English

### 1. Your account

- **Turn on two-factor authentication (2FA) first.** Settings → Security →
  **Enable two-factor authentication**, then scan the code with an
  authenticator app (Google Authenticator, Authy…). From then on you enter a
  6-digit code at every sign-in.
- **Keep your authenticator safe.** If you lose your phone, you cannot sign in
  until your technical contact removes the old 2FA from the system (see §8).
  Most authenticator apps can back up to the cloud: turn that on.
- Only owners can see the owner screens. Never share your sign-in.

### 2. Your day: the Today page

Signing in opens **Today**. It shows, in one place:

| Box | What to do |
|---|---|
| Attendance to mark | **Take attendance** for any class today, including another teacher's |
| Unread messages | Open and reply |
| Teachers to approve | **Approve** or **Deny** right there |
| At-risk students | Students whose attendance is slipping — worth a message |
| Teacher hours this month | Running payroll total |

Everything else is in six groups on the left (on a phone: the menu button):
**Today · Classes · People · Messages · Money & reports · More**.

### 3. Teachers and students

- New sign-ups are always **students**. Someone who asks to be a teacher waits
  for you: approve them on Today, or People → **Pending teacher requests**.
- People → **All users** lets you **Make teacher**, **Make student** or
  **Make owner**.
- ⚠️ **Make owner** gives full control, including over you. Use it only for a
  co-owner you trust.
- ⚠️ Never change **your own** role. If you are the only owner, you would lock
  yourself out of the owner screens.
- When a teacher leaves, **Make student** removes their teacher access while
  keeping their past classes and hours for payroll.

### 4. Messages: the one rule

- You can message anyone, one person or everyone (Announcements).
- Teachers and students can **only reply to you**. They can never message each
  other, and students never see teachers' email or phone. This is deliberate.

### 5. Payroll and money

Money & reports → **Payroll hours** shows each teacher's logged minutes for the
month. Hours come from teachers starting and ending their sessions. If a
teacher forgets, the session shows as not logged; ask them to log it.

### 6. "I can't sign in" (teachers, students, you)

1. On the login page, tap **Forgot password?** and enter the account email.
2. Open the email **in the same browser** and choose a new password. Other
   devices on that account are signed out.
3. Links expire. If it says the link has expired, request a new one.
4. Someone who signed up with **Continue with Google** has no WELC password.
   They should use the Google button again.
5. If they no longer have access to that email address, contact your
   technical contact (§8).

### 7. Checking what happened

More → **Activity** is the activity log: sign-ins, role changes, password
resets, broadcasts. Use it if something changed and nobody remembers doing it.

### 8. Backups and who to call

- The database is exported **every night at 03:00 (Korea time)**, encrypted.
  Backups are kept for 90 days.
- The backup is locked with a **passphrase**. Keep a written copy somewhere
  safe and offline. **Without it, every backup is unreadable.**
- Restoring a backup is a technical job: contact your technical contact. Tell
  them the date of the last good data.
- Technical setup and restore steps: `ops/BACKUP-AND-RECOVERY.md`.

**Technical contact:** ______________________ (name, phone, email)

When reporting a problem, send: what you were doing, the time, a screenshot,
and which account (email) was affected.

---

## 한국어

### 1. 내 계정

- **가장 먼저 2단계 인증을 켜 주세요.** 설정 → 보안 → **2단계 인증 사용**을
  누르고, 인증 앱(Google Authenticator, Authy 등)으로 코드를 스캔합니다. 이후
  로그인할 때마다 6자리 코드를 입력합니다.
- **인증 앱을 잘 보관하세요.** 휴대폰을 잃어버리면 기술 담당자가 기존 2단계
  인증을 해제하기 전까지 로그인할 수 없습니다(8번 참고). 대부분의 인증 앱은
  클라우드 백업 기능이 있으니 켜 두세요.
- 원장 화면은 원장만 볼 수 있습니다. 로그인 정보는 절대 공유하지 마세요.

### 2. 하루 업무: 오늘 화면

로그인하면 **오늘** 화면이 열립니다. 한 곳에서 다음을 확인합니다.

| 항목 | 할 일 |
|---|---|
| 출석 체크할 수업 | 오늘 수업의 **출석 체크** (다른 강사의 수업 포함) |
| 읽지 않은 메시지 | 열어서 답장 |
| 승인 대기 강사 | 그 자리에서 **승인** 또는 **거절** |
| 관심 필요 학생 | 출석이 줄고 있는 학생 — 메시지를 보내 보세요 |
| 이번 달 강사 시간 | 급여 시간 합계 |

나머지 메뉴는 왼쪽(휴대폰에서는 메뉴 버튼)의 여섯 그룹에 있습니다:
**오늘 · 수업 · 사용자 · 메시지 · 매출·리포트 · 더보기**.

### 3. 강사와 학생

- 새로 가입한 사람은 항상 **학생**입니다. 강사로 신청한 사람은 원장님의
  승인을 기다립니다. 오늘 화면이나 사용자 → **강사 승인 대기**에서 승인하세요.
- 사용자 → **전체 사용자**에서 **강사로 지정**, **학생으로 지정**,
  **원장으로 지정**을 할 수 있습니다.
- ⚠️ **원장으로 지정**은 원장님 계정을 포함한 모든 권한을 줍니다. 믿을 수
  있는 공동 원장에게만 사용하세요.
- ⚠️ **본인의** 역할은 절대 바꾸지 마세요. 원장이 한 명뿐이면 원장 화면에
  다시 들어올 수 없게 됩니다.
- 강사가 그만두면 **학생으로 지정**하세요. 강사 권한은 사라지고, 지난 수업과
  급여 시간 기록은 그대로 남습니다.

### 4. 메시지: 단 하나의 규칙

- 원장님은 누구에게나 메시지를 보낼 수 있습니다(한 명 또는 전체 공지).
- 강사와 학생은 **원장님에게만 답장**할 수 있습니다. 서로에게는 메시지를 보낼
  수 없고, 학생은 강사의 이메일이나 전화번호를 볼 수 없습니다. 의도된
  설계입니다.

### 5. 급여와 매출

매출·리포트 → **급여 시간**에서 강사별 이번 달 수업 시간을 볼 수 있습니다.
시간은 강사가 수업을 시작하고 종료할 때 기록됩니다. 강사가 잊으면 해당 수업이
기록되지 않은 상태로 표시되니, 강사에게 기록을 요청하세요.

### 6. "로그인이 안 돼요" (강사, 학생, 원장 모두)

1. 로그인 화면에서 **비밀번호를 잊으셨나요?**를 누르고 계정 이메일을
   입력합니다.
2. 받은 이메일을 **같은 브라우저에서** 열고 새 비밀번호를 정합니다. 그 계정으로
   로그인된 다른 기기는 로그아웃됩니다.
3. 링크에는 유효 기간이 있습니다. 만료되었다고 나오면 새 링크를 요청하세요.
4. **Google로 계속하기**로 가입한 사람은 WELC 비밀번호가 없습니다. Google
   버튼으로 다시 로그인하면 됩니다.
5. 그 이메일 주소를 더 이상 쓸 수 없다면 기술 담당자에게 연락하세요(8번).

### 7. 무슨 일이 있었는지 확인하기

더보기 → **활동 기록**에서 로그인, 역할 변경, 비밀번호 재설정, 공지 발송 등을
볼 수 있습니다. 무언가 바뀌었는데 아무도 기억하지 못할 때 확인하세요.

### 8. 백업과 연락처

- 데이터베이스는 **매일 밤 03:00(한국 시간)**에 암호화되어 백업되며, 90일간
  보관됩니다.
- 백업은 **암호(패스프레이즈)**로 잠겨 있습니다. 종이에 적어 안전한 곳에
  보관하세요. **암호가 없으면 모든 백업을 열 수 없습니다.**
- 백업 복원은 기술 작업입니다. 기술 담당자에게 연락하고, 마지막으로 데이터가
  정상이었던 날짜를 알려 주세요.
- 기술 설정 및 복원 절차: `ops/BACKUP-AND-RECOVERY.md`

**기술 담당자:** ______________________ (이름, 전화번호, 이메일)

문제를 알릴 때는 무엇을 하던 중이었는지, 시간, 화면 캡처, 어떤 계정(이메일)인지
함께 보내 주세요.
