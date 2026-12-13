/* ============================================================
   梶原果樹園アプリ 共通ログイン確認（auth-gate.js）

   役割：
     ・ログインしていない人はアプリを開けない（login.html へ送る）
     ・ログイン済みなら今までどおり。邪魔はしない
     ・画面左下に小さな「👤」ボタン（誰でログイン中か確認／ログアウト）

   設置方法：
     各アプリHTMLの <head> 内、FIREBASE_CONFIG を書いた
     </script> のすぐ後ろに、次の2行を貼り付ける。

       <script src="https://www.gstatic.com/firebasejs/10.12.0/firebase-auth-compat.js"></script>
       <script src="auth-gate.js"></script>

   注意：login.html にはこのファイルを入れないこと（堂々巡りになります）
   ============================================================ */
(function () {
  'use strict';

  var FLAG = 'kajiwara_signed_in';   // ログイン済みの目印（その端末の中だけに保存）
  var LOGIN_PAGE = 'login.html';

  if (typeof firebase === 'undefined' || typeof FIREBASE_CONFIG === 'undefined') {
    console.error('[auth-gate] Firebase SDK または FIREBASE_CONFIG が見つかりません。読み込み順を確認してください。');
    return;
  }

  /* --- 1) Firebase を初期化（アプリ側が再度呼んでもエラーにしない） --- */
  try {
    if (!firebase.apps || !firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
  } catch (e) {
    console.error('[auth-gate] initializeApp 失敗', e);
  }
  var _origInit = firebase.initializeApp;
  firebase.initializeApp = function () {
    if (firebase.apps && firebase.apps.length) return firebase.app();
    return _origInit.apply(firebase, arguments);
  };

  /* --- 2) 認証をここで用意する
         （アプリ本体より先に用意することで、データベース通信に
           ログイン情報が自動的に付くようになる） --- */
  var auth = firebase.auth();
  try {
    auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);  // 一度ログインすれば次回から不要
  } catch (e) { /* 古い端末でも止めない */ }

  /* --- 3) 未ログインなら、アプリ本体が動き出す前にログイン画面へ --- */
  // pathname は日本語ファイル名が %E9%9B%87… の形になっているので、
  // 一度ふつうの文字に戻してから next= に載せる（二重エンコード防止）
  var file = location.pathname.split('/').pop();
  try { file = decodeURIComponent(file); } catch (e) {}
  var here = file + location.search;
  if (!file) here = 'index.html' + location.search;

  function toLogin() {
    try { localStorage.removeItem(FLAG); } catch (e) {}
    location.replace(LOGIN_PAGE + '?next=' + encodeURIComponent(here));
  }

  var flag = null;
  try { flag = localStorage.getItem(FLAG); } catch (e) {}
  if (flag !== '1') { toLogin(); return; }

  /* --- 4) 本当に有効なログインか確認する
         （パスワード変更・アカウント削除などで無効になっている場合に対応） --- */
  auth.onAuthStateChanged(function (user) {
    if (user) {
      try { localStorage.setItem(FLAG, '1'); } catch (e) {}
      addBadge(user);
    } else {
      toLogin();
    }
  });

  /* --- 5) 左下の小さな「👤」ボタン --- */
  function addBadge(user) {
    function build() {
      if (document.getElementById('kajiwara-auth-badge')) return;

      var btn = document.createElement('button');
      btn.id = 'kajiwara-auth-badge';
      btn.type = 'button';
      btn.textContent = '👤';
      btn.setAttribute('aria-label', 'ログイン情報');
      btn.style.cssText =
        'position:fixed;left:6px;bottom:6px;z-index:2147483000;' +
        'width:34px;height:34px;border-radius:50%;border:none;' +
        'background:rgba(255,255,255,0.85);box-shadow:0 1px 5px rgba(0,0,0,0.3);' +
        'font-size:16px;line-height:1;padding:0;cursor:pointer;opacity:0.6;' +
        '-webkit-appearance:none;';

      var panel = document.createElement('div');
      panel.style.cssText =
        'position:fixed;left:6px;bottom:46px;z-index:2147483000;display:none;' +
        'background:#fff;border-radius:10px;box-shadow:0 3px 14px rgba(0,0,0,0.3);' +
        'padding:12px 14px;font-family:sans-serif;font-size:13px;color:#333;' +
        'max-width:calc(100vw - 20px);';

      var who = document.createElement('div');
      who.textContent = user.email || 'ログイン中';
      who.style.cssText = 'margin-bottom:10px;word-break:break-all;font-weight:700;';

      var out = document.createElement('button');
      out.type = 'button';
      out.textContent = 'ログアウト';
      out.style.cssText =
        'display:block;width:100%;padding:8px 14px;border:none;border-radius:7px;' +
        'background:#c0392b;color:#fff;font-size:13px;font-weight:700;cursor:pointer;' +
        '-webkit-appearance:none;';
      out.onclick = function () {
        if (!confirm('ログアウトします。次に使うときは、またメールアドレスとパスワードの入力が必要です。よろしいですか？')) return;
        window.KAJIWARA_AUTH.signOut();
      };

      panel.appendChild(who);
      panel.appendChild(out);
      btn.onclick = function () {
        panel.style.display = (panel.style.display === 'none') ? 'block' : 'none';
      };

      document.body.appendChild(btn);
      document.body.appendChild(panel);
    }

    if (document.body) build();
    else document.addEventListener('DOMContentLoaded', build);
  }

  /* --- 6) 他の場所から呼べるように --- */
  window.KAJIWARA_AUTH = {
    user: function () { return auth.currentUser; },
    signOut: function () {
      try { localStorage.removeItem(FLAG); } catch (e) {}
      auth.signOut()
        .then(function () { location.replace(LOGIN_PAGE); })
        .catch(function () { location.replace(LOGIN_PAGE); });
    }
  };
})();
