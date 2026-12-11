
(() => {
  if (window.__FB_VISIBLE_RESHARES_CONTENT_V03__) return;
  window.__FB_VISIBLE_RESHARES_CONTENT_V03__ = true;

  // Release builds keep developer diagnostics disabled.
  const DEBUG = false;

  // Firefox:
  // Inject pageBridge.js as a REAL page script instead of a MAIN-world
  // WebExtension content script. Firefox's WebExtension MAIN world can expose
  // Facebook objects through XrayWrapper, which breaks some of Facebook's
  // module/React object operations.
  //
  // A web-accessible script element executes in Facebook's own JS realm.
  const extensionRuntime =
    globalThis.browser?.runtime ||
    globalThis.chrome?.runtime ||
    null;

  if (!extensionRuntime?.getURL) {
    DEBUG && console.error("[FBVR] Extension runtime API unavailable.");
    return;
  }

  const bridgeScript = document.createElement("script");
  bridgeScript.src = extensionRuntime.getURL("pageBridge.js");
  bridgeScript.async = false;
  bridgeScript.dataset.fbvrPageBridge = "1";
  bridgeScript.onload = () => bridgeScript.remove();
  bridgeScript.onerror = () => {
    DEBUG && console.error("[FBVR] Could not inject Firefox page bridge.");
    bridgeScript.remove();
  };
  (document.head || document.documentElement).appendChild(bridgeScript);

  const pending = new Map();
  let requestSeq = 0;

  // Track Facebook SPA navigation separately from a hard page load.
  // A Reel opened directly by URL is already known to work correctly in
  // v1.4.34; the special path below is only for Feed -> full-screen Reel.
  let fbvrLastURL = location.href;
  let fbvrReelEnteredViaSpa = false;
  let fbvrNavigationGeneration = 0;

  const UI_TRANSLATIONS = {"en":{"retry":"Retry","title":"People who shared this","close":"Close","loadingShares":"Loading shared posts…","couldNotResolve":"Could not resolve this post.","resolveDetails":"Facebook exposed the Share control, but this card did not expose a usable post ID.","noVisibleReshares":"No visible shared posts were returned for this post.","privacyNotice":"Some posts may not appear here due to their privacy settings","failedLoadShares":"Failed to load shares.","mostRelevant":"Most relevant","newest":"Newest","allComments":"All comments","viewMoreCommentsFacebook":"View more comments on Facebook","viewMoreReplies":"View more replies","loading":"Loading…","loadingReplies":"Loading replies…","couldNotLoadReplies":"Could not load replies.","openSharedPost":"Open this shared post","openProfile":"Open {name}'s profile","public":"Public","restrictedAudience":"Friends / restricted audience","hoverLoadNames":"Hover to load names","andMore":"and {count} more","replied":"replied","reply":"reply","replies":"replies","viewMoreComments":"View {count} more comments","refresh":"Refresh","sharers":"Sharers"},"th":{"retry":"\u0e25\u0e2d\u0e07\u0e2d\u0e35\u0e01\u0e04\u0e23\u0e31\u0e49\u0e07","title":"ผู้ที่แชร์โพสต์นี้","close":"ปิด","loadingShares":"กำลังโหลดโพสต์ที่แชร์…","couldNotResolve":"ไม่สามารถระบุโพสต์นี้ได้","resolveDetails":"Facebook แสดงปุ่มแชร์ แต่การ์ดนี้ไม่มีรหัสโพสต์ที่ใช้งานได้","noVisibleReshares":"ไม่พบโพสต์ที่แชร์ซึ่งคุณสามารถดูได้","privacyNotice":"บางโพสต์อาจไม่แสดงที่นี่เนื่องจากการตั้งค่าความเป็นส่วนตัว","failedLoadShares":"โหลดการแชร์ไม่สำเร็จ","mostRelevant":"เกี่ยวข้องมากที่สุด","newest":"ใหม่ล่าสุด","allComments":"ความคิดเห็นทั้งหมด","viewMoreCommentsFacebook":"ดูความคิดเห็นเพิ่มเติมบน Facebook","viewMoreReplies":"ดูการตอบกลับเพิ่มเติม","loading":"กำลังโหลด…","loadingReplies":"กำลังโหลดการตอบกลับ…","couldNotLoadReplies":"โหลดการตอบกลับไม่สำเร็จ","openSharedPost":"เปิดโพสต์ที่แชร์นี้","openProfile":"เปิดโปรไฟล์ของ {name}","public":"สาธารณะ","restrictedAudience":"เพื่อน / ผู้ชมที่จำกัด","hoverLoadNames":"วางเมาส์เพื่อโหลดรายชื่อ","andMore":"และอีก {count} คน","replied":"ตอบกลับ","reply":"การตอบกลับ","replies":"การตอบกลับ","viewMoreComments":"ดูอีก {count} ความคิดเห็น","refresh":"รีเฟรช","sharers":"ผู้แชร์"},"es":{"title":"Personas que compartieron esto","close":"Cerrar","loadingShares":"Cargando publicaciones compartidas…","couldNotResolve":"No se pudo identificar esta publicación.","noVisibleReshares":"No se encontraron publicaciones compartidas visibles.","privacyNotice":"Es posible que algunas publicaciones no aparezcan aquí debido a su configuración de privacidad","failedLoadShares":"No se pudieron cargar las publicaciones compartidas.","mostRelevant":"Más relevantes","newest":"Más recientes","allComments":"Todos los comentarios","viewMoreCommentsFacebook":"Ver más comentarios en Facebook","viewMoreReplies":"Ver más respuestas","loading":"Cargando…","loadingReplies":"Cargando respuestas…","openSharedPost":"Abrir esta publicación compartida","openProfile":"Abrir el perfil de {name}","public":"Público","restrictedAudience":"Amigos / audiencia restringida","refresh":"Actualizar","sharers":"Compartieron"},"pt":{"title":"Pessoas que compartilharam isto","close":"Fechar","loadingShares":"Carregando publicações compartilhadas…","couldNotResolve":"Não foi possível identificar esta publicação.","noVisibleReshares":"Nenhuma publicação compartilhada visível foi encontrada.","privacyNotice":"Algumas publicações podem não aparecer aqui devido às configurações de privacidade","failedLoadShares":"Falha ao carregar compartilhamentos.","mostRelevant":"Mais relevantes","newest":"Mais recentes","allComments":"Todos os comentários","viewMoreCommentsFacebook":"Ver mais comentários no Facebook","viewMoreReplies":"Ver mais respostas","loading":"Carregando…","loadingReplies":"Carregando respostas…","openSharedPost":"Abrir esta publicação compartilhada","openProfile":"Abrir o perfil de {name}","public":"Público","restrictedAudience":"Amigos / público restrito","refresh":"Atualizar","sharers":"Compartilharam"},"fr":{"title":"Personnes ayant partagé ceci","close":"Fermer","loadingShares":"Chargement des publications partagées…","couldNotResolve":"Impossible d’identifier cette publication.","noVisibleReshares":"Aucune publication partagée visible n’a été trouvée.","privacyNotice":"Certaines publications peuvent ne pas apparaître ici en raison de leurs paramètres de confidentialité","failedLoadShares":"Impossible de charger les partages.","mostRelevant":"Les plus pertinents","newest":"Les plus récents","allComments":"Tous les commentaires","viewMoreCommentsFacebook":"Voir plus de commentaires sur Facebook","viewMoreReplies":"Voir plus de réponses","loading":"Chargement…","loadingReplies":"Chargement des réponses…","openSharedPost":"Ouvrir cette publication partagée","openProfile":"Ouvrir le profil de {name}","public":"Public","restrictedAudience":"Amis / audience restreinte","refresh":"Actualiser","sharers":"Partages"},"de":{"title":"Personen, die das geteilt haben","close":"Schließen","loadingShares":"Geteilte Beiträge werden geladen…","couldNotResolve":"Dieser Beitrag konnte nicht erkannt werden.","noVisibleReshares":"Keine sichtbaren geteilten Beiträge gefunden.","privacyNotice":"Einige Beiträge werden aufgrund ihrer Privatsphäre-Einstellungen möglicherweise nicht angezeigt","failedLoadShares":"Geteilte Beiträge konnten nicht geladen werden.","mostRelevant":"Relevanteste","newest":"Neueste","allComments":"Alle Kommentare","viewMoreCommentsFacebook":"Weitere Kommentare auf Facebook ansehen","viewMoreReplies":"Weitere Antworten ansehen","loading":"Wird geladen…","loadingReplies":"Antworten werden geladen…","openSharedPost":"Diesen geteilten Beitrag öffnen","openProfile":"Profil von {name} öffnen","public":"Öffentlich","restrictedAudience":"Freunde / eingeschränkte Zielgruppe","refresh":"Aktualisieren","sharers":"Geteilt von"},"it":{"title":"Persone che hanno condiviso","close":"Chiudi","loadingShares":"Caricamento dei post condivisi…","couldNotResolve":"Impossibile identificare questo post.","noVisibleReshares":"Nessun post condiviso visibile trovato.","privacyNotice":"Alcuni post potrebbero non apparire qui a causa delle impostazioni sulla privacy","failedLoadShares":"Impossibile caricare le condivisioni.","mostRelevant":"Più pertinenti","newest":"Più recenti","allComments":"Tutti i commenti","viewMoreReplies":"Visualizza altre risposte","loading":"Caricamento…","openSharedPost":"Apri questo post condiviso","public":"Pubblico","refresh":"Aggiorna","sharers":"Condivisioni"},"nl":{"title":"Mensen die dit hebben gedeeld","close":"Sluiten","loadingShares":"Gedeelde berichten laden…","couldNotResolve":"Dit bericht kon niet worden herkend.","noVisibleReshares":"Geen zichtbare gedeelde berichten gevonden.","privacyNotice":"Sommige berichten worden mogelijk niet weergegeven vanwege hun privacy-instellingen","failedLoadShares":"Delen kon niet worden geladen.","mostRelevant":"Meest relevant","newest":"Nieuwste","allComments":"Alle opmerkingen","viewMoreReplies":"Meer antwoorden bekijken","loading":"Laden…","openSharedPost":"Dit gedeelde bericht openen","public":"Openbaar","refresh":"Vernieuwen","sharers":"Delers"},"ru":{"title":"Кто поделился этой публикацией","close":"Закрыть","loadingShares":"Загрузка публикаций…","couldNotResolve":"Не удалось определить эту публикацию.","noVisibleReshares":"Доступные репосты не найдены.","privacyNotice":"Некоторые публикации могут не отображаться из-за настроек конфиденциальности","failedLoadShares":"Не удалось загрузить репосты.","mostRelevant":"Сначала актуальные","newest":"Сначала новые","allComments":"Все комментарии","viewMoreReplies":"Посмотреть больше ответов","loading":"Загрузка…","openSharedPost":"Открыть эту публикацию","public":"Доступно всем","refresh":"Обновить","sharers":"Поделились"},"uk":{"title":"Хто поділився цим дописом","close":"Закрити","loadingShares":"Завантаження поширених дописів…","couldNotResolve":"Не вдалося визначити цей допис.","noVisibleReshares":"Видимих поширених дописів не знайдено.","privacyNotice":"Деякі дописи можуть не відображатися через налаштування конфіденційності","failedLoadShares":"Не вдалося завантажити поширення.","mostRelevant":"Найактуальніші","newest":"Найновіші","allComments":"Усі коментарі","loading":"Завантаження…","public":"Публічно","refresh":"Оновити","sharers":"Поширили"},"pl":{"title":"Osoby, które udostępniły ten post","close":"Zamknij","loadingShares":"Ładowanie udostępnionych postów…","couldNotResolve":"Nie udało się rozpoznać tego posta.","noVisibleReshares":"Nie znaleziono widocznych udostępnionych postów.","privacyNotice":"Niektóre posty mogą się tutaj nie pojawić ze względu na ustawienia prywatności","failedLoadShares":"Nie udało się załadować udostępnień.","mostRelevant":"Najtrafniejsze","newest":"Najnowsze","allComments":"Wszystkie komentarze","loading":"Ładowanie…","public":"Publiczne","refresh":"Odśwież","sharers":"Udostępnili"},"tr":{"title":"Bunu paylaşan kişiler","close":"Kapat","loadingShares":"Paylaşılan gönderiler yükleniyor…","couldNotResolve":"Bu gönderi belirlenemedi.","noVisibleReshares":"Görülebilen paylaşılmış gönderi bulunamadı.","privacyNotice":"Gizlilik ayarları nedeniyle bazı gönderiler burada görünmeyebilir","failedLoadShares":"Paylaşımlar yüklenemedi.","mostRelevant":"En alakalı","newest":"En yeni","allComments":"Tüm yorumlar","loading":"Yükleniyor…","public":"Herkese açık","refresh":"Yenile","sharers":"Paylaşanlar"},"ar":{"title":"الأشخاص الذين شاركوا هذا المنشور","close":"إغلاق","loadingShares":"جارٍ تحميل المنشورات التي تمت مشاركتها…","couldNotResolve":"تعذر تحديد هذا المنشور.","noVisibleReshares":"لم يتم العثور على منشورات مشاركة مرئية.","privacyNotice":"قد لا تظهر بعض المنشورات هنا بسبب إعدادات الخصوصية الخاصة بها","failedLoadShares":"تعذر تحميل المشاركات.","mostRelevant":"الأكثر صلة","newest":"الأحدث","allComments":"كل التعليقات","loading":"جارٍ التحميل…","public":"عام","refresh":"تحديث","sharers":"المشاركون"},"hi":{"title":"इसे साझा करने वाले लोग","close":"बंद करें","loadingShares":"साझा पोस्ट लोड हो रही हैं…","couldNotResolve":"इस पोस्ट की पहचान नहीं हो सकी।","noVisibleReshares":"कोई दिखाई देने वाली साझा पोस्ट नहीं मिली।","privacyNotice":"गोपनीयता सेटिंग के कारण कुछ पोस्ट यहाँ दिखाई नहीं दे सकती हैं","failedLoadShares":"शेयर लोड नहीं हो सके।","mostRelevant":"सबसे प्रासंगिक","newest":"नवीनतम","allComments":"सभी टिप्पणियाँ","loading":"लोड हो रहा है…","public":"सार्वजनिक","refresh":"रीफ़्रेश करें","sharers":"शेयर करने वाले"},"id":{"title":"Orang yang membagikan ini","close":"Tutup","loadingShares":"Memuat postingan yang dibagikan…","couldNotResolve":"Postingan ini tidak dapat dikenali.","noVisibleReshares":"Tidak ada postingan bagikan yang terlihat.","privacyNotice":"Beberapa postingan mungkin tidak muncul di sini karena pengaturan privasinya","failedLoadShares":"Gagal memuat bagikan.","mostRelevant":"Paling relevan","newest":"Terbaru","allComments":"Semua komentar","viewMoreCommentsFacebook":"Lihat komentar lainnya di Facebook","viewMoreReplies":"Lihat balasan lainnya","loading":"Memuat…","loadingReplies":"Memuat balasan…","openSharedPost":"Buka postingan yang dibagikan ini","openProfile":"Buka profil {name}","public":"Publik","restrictedAudience":"Teman / pemirsa terbatas","refresh":"Muat ulang","sharers":"Pembagi"},"ms":{"title":"Orang yang berkongsi ini","close":"Tutup","loadingShares":"Memuatkan siaran yang dikongsi…","couldNotResolve":"Siaran ini tidak dapat dikenal pasti.","noVisibleReshares":"Tiada siaran kongsi yang boleh dilihat.","privacyNotice":"Sesetengah siaran mungkin tidak muncul di sini kerana tetapan privasinya","failedLoadShares":"Gagal memuatkan perkongsian.","mostRelevant":"Paling relevan","newest":"Terbaharu","allComments":"Semua komen","loading":"Memuatkan…","public":"Awam","refresh":"Muat semula","sharers":"Pengongsi"},"vi":{"title":"Những người đã chia sẻ bài viết này","close":"Đóng","loadingShares":"Đang tải các bài viết được chia sẻ…","couldNotResolve":"Không thể xác định bài viết này.","noVisibleReshares":"Không có bài chia sẻ nào hiển thị.","privacyNotice":"Một số bài viết có thể không xuất hiện ở đây do cài đặt quyền riêng tư","failedLoadShares":"Không thể tải các lượt chia sẻ.","mostRelevant":"Phù hợp nhất","newest":"Mới nhất","allComments":"Tất cả bình luận","viewMoreCommentsFacebook":"Xem thêm bình luận trên Facebook","viewMoreReplies":"Xem thêm phản hồi","loading":"Đang tải…","loadingReplies":"Đang tải phản hồi…","openSharedPost":"Mở bài viết đã chia sẻ này","openProfile":"Mở trang cá nhân của {name}","public":"Công khai","restrictedAudience":"Bạn bè / đối tượng bị giới hạn","refresh":"Làm mới","sharers":"Người chia sẻ"},"ja":{"title":"この投稿をシェアした人","close":"閉じる","loadingShares":"シェアされた投稿を読み込み中…","couldNotResolve":"この投稿を特定できませんでした。","noVisibleReshares":"表示できるシェア投稿はありません。","privacyNotice":"プライバシー設定により、一部の投稿がここに表示されない場合があります","failedLoadShares":"シェアを読み込めませんでした。","mostRelevant":"関連度の高い順","newest":"新しい順","allComments":"すべてのコメント","viewMoreCommentsFacebook":"Facebookでさらにコメントを見る","viewMoreReplies":"返信をさらに表示","loading":"読み込み中…","loadingReplies":"返信を読み込み中…","openSharedPost":"このシェア投稿を開く","openProfile":"{name}のプロフィールを開く","public":"公開","restrictedAudience":"友達 / 制限された共有範囲","refresh":"更新","sharers":"シェアした人"},"ko":{"title":"이 게시물을 공유한 사람","close":"닫기","loadingShares":"공유된 게시물 불러오는 중…","couldNotResolve":"이 게시물을 확인할 수 없습니다.","noVisibleReshares":"표시할 수 있는 공유 게시물이 없습니다.","privacyNotice":"공개 범위 설정에 따라 일부 게시물이 여기에 표시되지 않을 수 있습니다","failedLoadShares":"공유를 불러오지 못했습니다.","mostRelevant":"관련성 높은 순","newest":"최신순","allComments":"모든 댓글","viewMoreCommentsFacebook":"Facebook에서 댓글 더 보기","viewMoreReplies":"답글 더 보기","loading":"불러오는 중…","loadingReplies":"답글 불러오는 중…","openSharedPost":"이 공유 게시물 열기","openProfile":"{name}님의 프로필 열기","public":"전체 공개","restrictedAudience":"친구 / 제한된 공개 범위","refresh":"새로고침","sharers":"공유한 사람"},"zh-cn":{"title":"分享了此帖的人","close":"关闭","loadingShares":"正在加载分享的帖子…","couldNotResolve":"无法识别此帖子。","noVisibleReshares":"没有可见的分享帖子。","privacyNotice":"由于隐私设置，某些帖子可能不会显示在这里","failedLoadShares":"无法加载分享内容。","mostRelevant":"最相关","newest":"最新","allComments":"所有评论","viewMoreCommentsFacebook":"在 Facebook 上查看更多评论","viewMoreReplies":"查看更多回复","loading":"正在加载…","loadingReplies":"正在加载回复…","openSharedPost":"打开这条分享帖子","openProfile":"打开 {name} 的个人主页","public":"公开","restrictedAudience":"好友 / 受限受众","refresh":"刷新","sharers":"分享者"},"zh-tw":{"title":"分享這則貼文的人","close":"關閉","loadingShares":"正在載入分享的貼文…","couldNotResolve":"無法辨識這則貼文。","noVisibleReshares":"沒有可顯示的分享貼文。","privacyNotice":"由於隱私設定，部分貼文可能不會顯示在這裡","failedLoadShares":"無法載入分享內容。","mostRelevant":"最相關","newest":"最新","allComments":"所有留言","viewMoreCommentsFacebook":"在 Facebook 查看更多留言","viewMoreReplies":"查看更多回覆","loading":"載入中…","loadingReplies":"正在載入回覆…","openSharedPost":"開啟這則分享貼文","openProfile":"開啟 {name} 的個人檔案","public":"公開","restrictedAudience":"朋友 / 受限對象","refresh":"重新整理","sharers":"分享者"},"fil":{"title":"Mga taong nagbahagi nito","close":"Isara","loadingShares":"Nilo-load ang mga ibinahaging post…","couldNotResolve":"Hindi matukoy ang post na ito.","noVisibleReshares":"Walang nakitang ibinahaging post na maaaring makita.","privacyNotice":"Maaaring hindi lumitaw dito ang ilang post dahil sa kanilang privacy settings","failedLoadShares":"Hindi ma-load ang mga share.","mostRelevant":"Pinakanauugnay","newest":"Pinakabago","allComments":"Lahat ng komento","loading":"Naglo-load…","public":"Pampubliko","refresh":"I-refresh","sharers":"Nagbahagi"},"sv":{"title":"Personer som delade detta","close":"Stäng","loadingShares":"Läser in delade inlägg…","couldNotResolve":"Det gick inte att identifiera inlägget.","noVisibleReshares":"Inga synliga delade inlägg hittades.","privacyNotice":"Vissa inlägg kanske inte visas här på grund av sina sekretessinställningar","failedLoadShares":"Det gick inte att läsa in delningar.","mostRelevant":"Mest relevanta","newest":"Nyaste","allComments":"Alla kommentarer","loading":"Läser in…","public":"Offentligt","refresh":"Uppdatera","sharers":"Delare"},"no":{"title":"Personer som delte dette","close":"Lukk","loadingShares":"Laster delte innlegg…","couldNotResolve":"Kunne ikke identifisere dette innlegget.","noVisibleReshares":"Ingen synlige delte innlegg ble funnet.","privacyNotice":"Enkelte innlegg vises kanskje ikke her på grunn av personverninnstillingene","failedLoadShares":"Kunne ikke laste delinger.","mostRelevant":"Mest relevante","newest":"Nyeste","allComments":"Alle kommentarer","loading":"Laster…","public":"Offentlig","refresh":"Oppdater","sharers":"Delere"},"da":{"title":"Personer, der delte dette","close":"Luk","loadingShares":"Indlæser delte opslag…","couldNotResolve":"Opslaget kunne ikke identificeres.","noVisibleReshares":"Der blev ikke fundet synlige delte opslag.","privacyNotice":"Nogle opslag vises muligvis ikke her på grund af deres privatindstillinger","failedLoadShares":"Delinger kunne ikke indlæses.","mostRelevant":"Mest relevante","newest":"Nyeste","allComments":"Alle kommentarer","loading":"Indlæser…","public":"Offentligt","refresh":"Opdater","sharers":"Delere"},"fi":{"title":"Tämän jakaneet henkilöt","close":"Sulje","loadingShares":"Ladataan jaettuja julkaisuja…","couldNotResolve":"Tätä julkaisua ei voitu tunnistaa.","noVisibleReshares":"Näkyviä jaettuja julkaisuja ei löytynyt.","privacyNotice":"Jotkin julkaisut eivät ehkä näy tässä yksityisyysasetusten vuoksi","failedLoadShares":"Jakoja ei voitu ladata.","mostRelevant":"Osuvimmat","newest":"Uusimmat","allComments":"Kaikki kommentit","loading":"Ladataan…","public":"Julkinen","refresh":"Päivitä","sharers":"Jakajat"},"cs":{"title":"Lidé, kteří to sdíleli","close":"Zavřít","loadingShares":"Načítání sdílených příspěvků…","couldNotResolve":"Tento příspěvek se nepodařilo určit.","noVisibleReshares":"Nebyly nalezeny žádné viditelné sdílené příspěvky.","privacyNotice":"Některé příspěvky se zde nemusí zobrazit kvůli nastavení soukromí","failedLoadShares":"Sdílení se nepodařilo načíst.","mostRelevant":"Nejrelevantnější","newest":"Nejnovější","allComments":"Všechny komentáře","loading":"Načítání…","public":"Veřejné","refresh":"Obnovit","sharers":"Sdílející"},"ro":{"title":"Persoanele care au distribuit","close":"Închide","loadingShares":"Se încarcă postările distribuite…","couldNotResolve":"Această postare nu a putut fi identificată.","noVisibleReshares":"Nu au fost găsite postări distribuite vizibile.","privacyNotice":"Este posibil ca unele postări să nu apară aici din cauza setărilor de confidențialitate","failedLoadShares":"Distribuirile nu au putut fi încărcate.","mostRelevant":"Cele mai relevante","newest":"Cele mai noi","allComments":"Toate comentariile","loading":"Se încarcă…","public":"Public","refresh":"Reîmprospătează","sharers":"Distribuiri"},"hu":{"title":"Akik megosztották ezt","close":"Bezárás","loadingShares":"Megosztott bejegyzések betöltése…","couldNotResolve":"A bejegyzés nem azonosítható.","noVisibleReshares":"Nem találhatók látható megosztott bejegyzések.","privacyNotice":"Egyes bejegyzések az adatvédelmi beállításaik miatt nem jelenhetnek meg itt","failedLoadShares":"A megosztások betöltése nem sikerült.","mostRelevant":"Legrelevánsabb","newest":"Legújabb","allComments":"Összes hozzászólás","loading":"Betöltés…","public":"Nyilvános","refresh":"Frissítés","sharers":"Megosztók"},"el":{"title":"Άτομα που το κοινοποίησαν","close":"Κλείσιμο","loadingShares":"Φόρτωση κοινοποιημένων δημοσιεύσεων…","couldNotResolve":"Δεν ήταν δυνατή η αναγνώριση αυτής της δημοσίευσης.","noVisibleReshares":"Δεν βρέθηκαν ορατές κοινοποιημένες δημοσιεύσεις.","privacyNotice":"Ορισμένες δημοσιεύσεις ενδέχεται να μην εμφανίζονται εδώ λόγω των ρυθμίσεων απορρήτου","failedLoadShares":"Δεν ήταν δυνατή η φόρτωση των κοινοποιήσεων.","mostRelevant":"Πιο σχετικά","newest":"Νεότερα","allComments":"Όλα τα σχόλια","loading":"Φόρτωση…","public":"Δημόσιο","refresh":"Ανανέωση","sharers":"Κοινοποιήσεις"}};

  function normalizedUILocale() {
    // Follow FACEBOOK'S own UI language first. Facebook account/site language
    // can differ from navigator.language (for example Facebook = Thai while
    // DevTools/browser locale = mr-IN).
    const facebookLocale =
      document.documentElement?.getAttribute("lang") ||
      document.documentElement?.lang ||
      "";

    const candidates = [
      facebookLocale,
      ...(navigator.languages || []),
      navigator.language || "en"
    ].filter(Boolean);

    for (const raw of candidates) {
      const locale = String(raw)
        .trim()
        .toLowerCase()
        .replace(/_/g, "-");

      if (UI_TRANSLATIONS[locale]) return locale;
      if (/^zh-(tw|hk|mo|hant)/.test(locale)) return "zh-tw";
      if (/^zh/.test(locale)) return "zh-cn";
      if (/^pt/.test(locale)) return "pt";
      if (/^(nb|nn|no)/.test(locale)) return "no";

      const base = locale.split("-")[0];
      if (UI_TRANSLATIONS[base]) return base;
    }

    return "en";
  }

  function t(key, vars = {}) {
    // Resolve dynamically instead of caching once at extension startup.
    // This lets newly opened FBVR controls/modal follow Facebook if the site
    // language changes during an SPA session.
    const uiLocale = normalizedUILocale();
    const table = UI_TRANSLATIONS[uiLocale] || UI_TRANSLATIONS.en;
    let value = table?.[key] ?? UI_TRANSLATIONS.en?.[key] ?? key;
    value = String(value);

    for (const [name, replacement] of Object.entries(vars)) {
      value = value.replaceAll(`{${name}}`, String(replacement ?? ""));
    }

    return value;
  }


  // Firefox-safe bridge transport.
  //
  // NEVER pass Object/Array payloads across the page <-> extension boundary.
  // Firefox exposes page-created values to content scripts through XrayWrapper.
  // If the extension later sorts, pushes to, or adds properties to one of
  // those wrapped values Firefox throws:
  //
  //   Not allowed to define cross-origin object as property on
  //   [Object] or [Array] XrayWrapper
  //
  // Strings are primitives, so they cross compartments without wrappers.
  // Each side JSON.parse()s the string and therefore owns the resulting data.
  const FBVR_REQUEST_PREFIX = "__FBVR_REQ_V1__:";
  const FBVR_RESPONSE_PREFIX = "__FBVR_RES_V1__:";

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    if (typeof event.data !== "string") return;
    if (!event.data.startsWith(FBVR_RESPONSE_PREFIX)) return;

    let msg;

    try {
      msg = JSON.parse(
        event.data.slice(FBVR_RESPONSE_PREFIX.length)
      );
    } catch (_) {
      return;
    }

    if (!msg || msg.source !== "FB_VISIBLE_RESHARES_BRIDGE") return;

    const entry = pending.get(msg.requestId);
    if (!entry) return;

    pending.delete(msg.requestId);

    if (msg.ok) {
      entry.resolve(msg.payload);
    } else {
      entry.reject(
        new Error(
          msg.error ||
          "Unknown Facebook query error"
        )
      );
    }
  });

  function bridgeRequest(type, data = {}, timeoutMs = 30000) {
    return new Promise((resolve, reject) => {
      const requestId =
        `fbr-${Date.now()}-${++requestSeq}`;

      pending.set(requestId, {
        resolve,
        reject
      });

      let encoded;

      try {
        encoded =
          FBVR_REQUEST_PREFIX +
          JSON.stringify({
            source: "FB_VISIBLE_RESHARES_CONTENT",
            requestId,
            type,
            ...data
          });
      } catch (error) {
        pending.delete(requestId);
        reject(error);
        return;
      }

      window.postMessage(encoded, "*");

      setTimeout(() => {
        if (!pending.has(requestId)) return;
        pending.delete(requestId);
        reject(
          new Error(
            "Timed out waiting for Facebook."
          )
        );
      }, timeoutMs);
    });
  }


  function decodeFeedbackCandidate(value) {
    try {
      const decoded = atob(value);
      const m = decoded.match(/^feedback:([0-9_]+|[0-9A-Za-z_-]+)$/);
      if (!m) return null;
      const rawToken = m[1];
      const postID = rawToken.includes("_") ? rawToken.split("_").pop() : rawToken;
      return { feedbackID: value, postID };
    } catch { return null; }
  }

  function feedbackFromPostID(postID) {
    if (!postID || !/^\d{8,}$/.test(String(postID))) return null;
    return {
      postID: String(postID),
      feedbackID: btoa(`feedback:${postID}`)
    };
  }

  function isProbablyTimestampAnchor(a) {
    if (!(a instanceof HTMLAnchorElement)) return false;
    if (/comment_id=|reply_comment_id=|reaction|ufi/i.test(a.href || "")) return false;
    if (a.querySelector("time") || a.closest("time")) return true;
    const text = [a.innerText || "", a.getAttribute("aria-label") || "",
      a.getAttribute("title") || ""].join(" ").replace(/\s+/g, " ").trim();
    if (!text || text.length > 120 || /^[#@]/.test(text)) return false;
    // Require date/time evidence; a short link label alone is not a timestamp.
    return /\p{N}/u.test(text) ||
      /^(?:just now|yesterday|today|เมื่อวาน|สักครู่|เมื่อสักครู่)$/i.test(text);
  }

  function canonicalPostPermalink(rawHref) {
    try {
      const url = new URL(String(rawHref || ""), location.href);
      url.hash = "";
      for (const key of [
        "comment_id", "reply_comment_id", "__cft__", "__tn__",
        "notif_id", "notif_t", "ref", "refid"
      ]) url.searchParams.delete(key);

      // Path-based post permalinks carry their complete identity in the path.
      // Removing the remaining tracking query prevents Facebook from returning
      // a comment-focused document instead of the outer post.
      if (/\/(?:posts|permalink)\/(?:pfbid|\d)/i.test(url.pathname)) {
        url.search = "";
      }
      return url.href;
    } catch (_) {
      return String(rawHref || "");
    }
  }

  function findPermalink(root) {
    const rootRect = root.getBoundingClientRect();
    const links = [...root.querySelectorAll('a[href]')];

    const scored = links.map(a => {
      if (a.closest('[data-ad-rendering-role="attached_story"]')) return null;
      const rawHref = a.href || "";
      const href = canonicalPostPermalink(rawHref);
      const r = a.getBoundingClientRect();
      let score = 0;

      // Reject avatar / profile picture albums only
      if (/[?&]set=(?:ecbf\.|p\.|pb\.)/i.test(href)) return null;

      // Reject ephemeral / avatar Story links on feed post cards
      if (/\/stories\//i.test(href)) return null;

      if (/\/groups\/[^/?#]+\/posts\/\d{8,}/i.test(href)) score += 300;
      else if (/\/groups\/[^/?#]+\/posts\/pfbid/i.test(href)) score += 295;
      else if (/\/groups\/[^/?#]+\/permalink\/\d{8,}/i.test(href)) score += 295;
      else if (/\/groups\/[^/?#]+\/permalink\/pfbid/i.test(href)) score += 295;
      else if (/\/posts\/pfbid/i.test(href)) score += 290;
      else if (/\/posts\/\d+/i.test(href)) score += 290;
      else if (/\/permalink\/(?:pfbid|\d+)/i.test(href)) score += 290;
      else if (/\/permalink\.php\?(?:.*&)?story_fbid=/i.test(href)) score += 285;
      else if (/\/story\.php\?(?:.*&)?story_fbid=/i.test(href)) score += 285;
      else if (/story_fbid=/i.test(href)) score += 280;
      else if (/\/reel\/\d+/i.test(href) || /\/reels\/\d+/i.test(href)) score += 275;
      else if (/\/watch\/?\?[^#]*v=\d+/i.test(href) || /\/watch\?v=\d+/i.test(href) || /\/videos\/\d+/i.test(href)) score += 275;
      else if (/\/share\/[pvr]\/[0-9A-Za-z_-]+/i.test(href)) score += 250;
      else if (/(?:\/photo\/?|\/photo\.php|\/photos\/)[^?#]*[?&]fbid=\d+/i.test(href)) score += 230;
      else if (/\/photos\/[^/?#]+\/\d+/i.test(href)) score += 230;
      else return null;

      const relativeY = r.top - rootRect.top;
      const isReelOrVideoLink = /\/reel\/\d+/i.test(href) || /\/watch\/?\?[^#]*v=\d+/i.test(href) || /\/videos\/\d+/i.test(href);

      // The real post permalink/timestamp sits in the post header.
      if (relativeY >= -10 && relativeY <= 180) score += 260;
      else if (relativeY <= rootRect.height * 0.25) score += 120;
      else if (!isReelOrVideoLink && relativeY >= rootRect.height * 0.45) score -= 240;

      if (isProbablyTimestampAnchor(a)) score += 220;

      // Penalize nested comment/reaction links.
      if (/comment_id=|reply_comment_id=|reaction|ufi/i.test(rawHref)) score -= 220;

      // CRITICAL for Reshared Posts:
      // If a link is inside a nested embedded post / attached story,
      // penalize it heavily so the outer post's header permalink always wins!
      const p = a.parentElement;
      if (
        p &&
        (
          p.closest('[data-ad-rendering-role="story_message"]') ||
          p.closest('[data-ad-rendering-role="attached_story"]') ||
          p.closest('div[role="article"] div[role="article"]')
        )
      ) {
        score -= 280;
      }

      return {
        a,
        href,
        score,
        relativeY,
        text: (a.innerText || a.getAttribute("aria-label") || "").trim()
      };
    }).filter(Boolean).filter(x => x.score > 0);

    scored.sort((a,b) => b.score - a.score);

    DEBUG && console.debug("[FBVR] permalink candidates", scored.slice(0, 8).map(x => ({
      href: x.href,
      score: x.score,
      y: Math.round(x.relativeY),
      text: x.text.slice(0, 60)
    })));

    return scored[0]?.href || null;
  }

  function isPostMediaAttachmentAnchor(a) {
    if (!(a instanceof HTMLAnchorElement)) return false;
    const href = a.href || "";
    if (!href) return false;

    // Reject avatar / profile picture albums only
    if (/[?&]set=(?:ecbf\.|p\.|pb\.)/i.test(href)) return false;

    // Reject links in header / author section
    if (a.closest('h2, h3, h4, [role="heading"], [data-ad-rendering-role="profile_name"]')) return false;

    // Reject small avatar / icon images (e.g. 40x40 circle)
    const img = a.querySelector("img");
    if (img) {
      const ir = img.getBoundingClientRect();
      if (ir.width > 0 && ir.width <= 70 && ir.height > 0 && ir.height <= 70) {
        return false;
      }
    }

    // Reject links inside nested reshare previews
    if (a.closest('[data-ad-rendering-role="attached_story"]')) return false;

    // Must match photo or video link patterns
    return (
      /(?:\/photo\/?|\/photo\.php|\/photos\/)[^?#]*[?&]fbid=\d{8,}/i.test(href) ||
      /\/photos\/[^/?#]+\/\d{8,}/i.test(href) ||
      /\/watch\/?\?[^#]*v=\d{8,}/i.test(href) ||
      /\/watch\?v=\d{8,}/i.test(href) ||
      /\/videos\/\d{8,}/i.test(href)
    );
  }

  function mediaTargetFromPermalink(permalink) {
    const href = String(permalink || "");
    if (!href || /[?&]set=(?:ecbf\.|p\.|pb\.)/i.test(href)) return null;

    const mediaID =
      (href.match(/[?&]fbid=(\d{8,})/i) ||
       href.match(/\/photos\/[^/?#]+\/(\d{8,})/i) ||
       href.match(/[?&]v=(\d{8,})/i) ||
       href.match(/\/videos\/(\d{8,})/i) || [])[1];

    return mediaID ? feedbackFromPostID(mediaID) : null;
  }

  function isNestedSharedContent(node, root = null) {
    if (!(node instanceof Element)) return false;
    if (node.closest('[data-ad-rendering-role="attached_story"]')) return true;
    const article = node.closest('[role="article"]');
    if (!article) return false;
    const parentArticle = article.parentElement?.closest('[role="article"]');
    return !!parentArticle && (!root || root.contains(parentArticle));
  }

  function localMediaTarget(root, permalink) {
    if (!(root instanceof HTMLElement) || !permalink) return null;
    const matchingAnchor = [...root.querySelectorAll('a[href]')].find(anchor =>
      canonicalPostPermalink(anchor.href) === permalink &&
      !isNestedSharedContent(anchor, root) &&
      isPostMediaAttachmentAnchor(anchor)
    );
    return matchingAnchor ? mediaTargetFromPermalink(permalink) : null;
  }

  function hasNestedSharedStory(root, shareMarker = null) {
    if (!(root instanceof HTMLElement)) return false;
    if (root.querySelector('[data-ad-rendering-role="attached_story"]')) return true;
    if (root.querySelectorAll('[data-ad-rendering-role="story_message"]').length > 1) return true;
    if (root.querySelectorAll('[data-ad-rendering-role="story_header"]').length > 1) return true;
    if (root.querySelectorAll('[data-ad-rendering-role="profile_name"]').length > 1) return true;

    // Facebook sometimes omits attached_story but retains a nested article.
    // Only articles before the action-bar Share control are story content;
    // comment/reply articles occur after it and must not slow normal posts.
    const markerRect = shareMarker instanceof HTMLElement
      ? shareMarker.getBoundingClientRect()
      : null;
    return [...root.querySelectorAll('[role="article"] [role="article"]')].some(article => {
      if (shareMarker && article.contains(shareMarker)) return false;
      if (shareMarker && typeof article.compareDocumentPosition === "function" && typeof Node !== "undefined") {
        return !!(article.compareDocumentPosition(shareMarker) & Node.DOCUMENT_POSITION_FOLLOWING);
      }
      const articleRect = article.getBoundingClientRect();
      return Number.isFinite(articleRect.top) && Number.isFinite(markerRect?.top) &&
        articleRect.top < markerRect.top;
    });
  }

  async function warmColdPostIdentity(root) {
    if (!(root instanceof HTMLElement)) return;
    const timestamp = coldTimestampControl(root);
    if (!timestamp) return;

    // English cold feed cards sometimes render a placeholder href on the
    // timestamp. Facebook's normal hover handlers prefetch the real Story and
    // hydrate its Relay feedback target without navigating away from the feed.
    for (const type of ["pointerover", "mouseover", "mouseenter"]) {
      try {
        // A plain Event crosses Firefox's content/page compartment boundary
        // reliably; constructing a page-targeted PointerEvent/MouseEvent with
        // an extension-realm `view` can throw before the retry path runs.
        timestamp.dispatchEvent(new Event(type, {
          bubbles: type !== "mouseenter",
          cancelable: true,
          composed: true
        }));
      } catch (_) {}
    }
    await new Promise(resolve => setTimeout(resolve, 350));
  }

  function coldTimestampControl(root) {
    if (!(root instanceof HTMLElement)) return null;
    return [...root.querySelectorAll('a[href]')].find(anchor => {
      const rawHref = String(anchor.getAttribute("href") || "");
      const href = String(anchor.href || rawHref);
      if (/[?&](?:comment_id|reply_comment_id)=/i.test(href) ||
          isNestedSharedContent(anchor, root)) return false;
      if (/\/photo|\/videos?\/|\/watch\?|\/reels?\/|\/stories\//i.test(href)) return false;
      if (!/[?&]__cft__|[?&]__tn__|#\?/i.test(href)) return false;
      return rawHref.startsWith("?") || isProbablyTimestampAnchor(anchor);
    }) || null;
  }

  function coldTimestampContextURL(root) {
    const timestamp = coldTimestampControl(root);
    if (!timestamp) return "";
    try {
      const url = new URL(
        String(timestamp.getAttribute("href") || timestamp.href || ""),
        location.href
      );
      url.hash = "";
      return url.href;
    } catch (_) {
      return "";
    }
  }

  function directMediaTargetWithColdRecovery(primary, root, shareMarker, permalink) {
    let recoveryPromise = null;
    const loadFallbackTargets = () => {
      if (recoveryPromise) return recoveryPromise;
      recoveryPromise = (async () => {
        let target = await resolveFeedbackFromPageWorld(root, shareMarker);
        if (!target?.feedbackID || !target.postID) {
          try {
            await warmColdPostIdentity(root);
          } catch (_) {}
          target = await resolveFeedbackFromPageWorld(root, shareMarker);
        }
        if (!target?.feedbackID || !target.postID) {
          target = null;
        }
        if (!target) {
          // English cold cards use a query-only timestamp. Preserve its
          // __cft__ context when requesting the page: Facebook can then return
          // the selected outer reshare in its preloaded data even though the
          // visible href has no post ID.
          const contextURL = coldTimestampContextURL(root);
          if (contextURL) {
            try {
              const response = await fetch(contextURL, {
                method: "GET",
                credentials: "include",
                cache: "no-store",
                headers: { "Accept": "text/html" }
              });
              if (response.ok) {
                const responseURL = canonicalPostPermalink(response.url || contextURL);
                const html = await response.text();
                const redirected = /\/(?:posts|permalink)\/(?:pfbid|\d)/i.test(responseURL)
                  ? extractExactPostIDFromPermalinkHTML(html, responseURL)
                  : null;
                const outerCandidates = extractOuterFeedbackTargetsForMediaHTML(
                  html,
                  permalink
                );
                const correlatedCandidates = outerCandidates.length
                  ? outerCandidates
                  : extractCorrelatedFeedbackTargets(html, permalink).map(candidate => ({
                      ...candidate,
                      source: "cold-context-media-correlation"
                    }));
                const candidates = [
                  redirected && { ...redirected, source: "cold-context-redirect" },
                  ...correlatedCandidates
                ].filter(candidate =>
                  candidate?.feedbackID && candidate.feedbackID !== primary.feedbackID
                );
                if (candidates.length) return candidates;
              }
            } catch (_) {}
          }
        }
        return target?.feedbackID && target.feedbackID !== primary.feedbackID
          ? [target]
          : [];
      })();
      return recoveryPromise;
    };
    return {
      ...primary,
      permalink,
      source: "direct-media-fallback",
      fallbackTargets: [],
      fallbackTargetsLoader: loadFallbackTargets
    };
  }

  function findPermalinkAcrossPostScopes(root) {
    if (!(root instanceof HTMLElement)) return null;

    // If we are currently inside a photo viewer / media theater modal or route,
    // the current URL IS the exact media theater permalink. Never walk upward into the background feed!
    const isPhotoOrMedia =
      String(location.pathname || "").toLowerCase().startsWith("/photo") ||
      String(location.pathname || "").toLowerCase().startsWith("/watch") ||
      String(location.pathname || "").toLowerCase().includes("/photos/") ||
      !!root.closest?.('div[data-pagelet*="MediaViewer"], div[data-pagelet*="Photo"]');

    if (isPhotoOrMedia) {
      return location.href;
    }

    // First use the exact resolved card.
    let permalink = findPermalink(root);
    if (permalink) return permalink;


    return null;
  }

  function exactPostFromPermalink(permalink) {
    if (!permalink) return null;

    let clean = String(permalink);

    try {
      const url = new URL(clean, location.href);
      clean = `${url.origin}${url.pathname}${url.search}`;
    } catch (_) {}

    // Never treat avatar sets as post permalinks
    if (/[?&]set=(?:ecbf\.|p\.|pb\.)/i.test(clean)) return null;

    let m;

    // Works for normal profile/page posts AND public-group URLs such as:
    // /groups/<group id or slug>/posts/<numeric post id>/
    if ((m = clean.match(/\/posts\/(\d{8,})(?:[/?#]|$)/i))) {
      return feedbackFromPostID(m[1]);
    }

    // Older normal/group permalink form.
    if ((m = clean.match(/\/permalink\/(\d{8,})(?:[/?#]|$)/i))) {
      return feedbackFromPostID(m[1]);
    }

    const storyMatch = clean.match(/\/stories\/(\d{10,})\/([^/?#]+)/i);
    if (storyMatch) {
      const opaquePostID = decodeStoryOpaquePostID(storyMatch[2]);
      // The route's first ID identifies the author, not the selected story.
      return opaquePostID ? feedbackFromPostID(opaquePostID) : null;
    }

    if ((m = clean.match(/\/stories\/(?:\d+|[0-9A-Za-z_.-]+)\/([^/?#]+)/i))) {
      const opaquePostID = decodeStoryOpaquePostID(m[1]);
      if (opaquePostID) {
        return feedbackFromPostID(opaquePostID);
      }
    }

    if ((m = clean.match(/\/stories\/(?:\d+|[0-9A-Za-z_.-]+)\/(\d{6,})/i))) {
      return feedbackFromPostID(m[1]);
    }

    if ((m = clean.match(/[?&]story_fbid=(\d{8,})/i))) {
      return feedbackFromPostID(m[1]);
    }

    // Photo, Video, and Reel URLs:
    // /photo/?fbid=..., /photos/..., /watch?v=..., /videos/..., /reel/...
    // These must fetch the permalink HTML because the canonical feedback target / story ID
    // resides inside Facebook's preloaded Relay state.

    return null;
  }

  function decodeStoryOpaquePostID(value) {
    if (typeof value !== "string" || !value) return "";
    try {
      let cleanVal = decodeURIComponent(value).replace(/\/+$/, "").trim();
      const padded = cleanVal + "=".repeat((4 - (cleanVal.length % 4)) % 4);
      const decoded = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
      const numbers = decoded.split(/[^0-9]+/).filter(s => /^\d{6,}$/.test(s));
      if (numbers.length > 0) {
        return numbers[numbers.length - 1];
      }
      return "";
    } catch (_) {
      return "";
    }
  }

  function extractExactPostIDFromPermalinkHTML(html, permalink) {
    const exact = exactPostFromPermalink(permalink);
    if (exact) return exact;
    if (!html || !permalink) return null;
    let target;
    try { target = new URL(permalink, location.href); } catch { return null; }
    const normalizeURL = raw => {
      try {
        const url = new URL(raw, target.origin);
        const identity = new URLSearchParams();
        for (const key of ["fbid", "v", "story_fbid", "id"]) {
          const value = url.searchParams.get(key);
          if (value) identity.set(key, value);
        }
        const query = identity.toString();
        return url.pathname.replace(/\/$/, "") + (query ? `?${query}` : "");
      } catch { return ""; }
    };
    const targetURL = normalizeURL(target.href);
    const reelID = (target.pathname.match(/^\/reels?\/(\d+)(?:\/|$)/) || [])[1];
    const roots = [];
    // Parse structured data only. Nearby text is not proof of post identity.
    try { roots.push(JSON.parse(html)); } catch {}
    for (const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
      try { roots.push(JSON.parse(match[1])); } catch {}
    }
    const matches = new Map();
    const addMatch = (candidate, score) => {
      if (!candidate?.feedbackID || !candidate?.postID) return;
      const previous = matches.get(candidate.feedbackID);
      if (!previous || score > previous.score) {
        matches.set(candidate.feedbackID, { candidate, score });
      }
    };
    let visited = 0;
    function walk(value, depth = 0) {
      if (!value || typeof value !== "object" || depth > 60 || ++visited > 100000) {
        return Infinity;
      }
      const urls = [value.url, value.permalink_url, value.comet_permalink_url,
        value.shareable_from_perspective_of_feed_ufi?.url];
      const matchesReel = reelID && [value.video_id, value.videoID,
        value.associated_video?.id, value.video?.id].some(id => String(id || "") === reelID);
      const directMatch = matchesReel ||
        urls.some(url => typeof url === "string" && normalizeURL(url) === targetURL);
      let targetDistance = directMatch ? 0 : Infinity;

      for (const [key, child] of Object.entries(value)) {
        if (key === "attached_story" || key === "attached_story_context") continue;
        const childDistance = walk(child, depth + 1);
        if (Number.isFinite(childDistance)) {
          targetDistance = Math.min(targetDistance, childDistance + 1);
        }
      }

      if (Number.isFinite(targetDistance)) {
        // Feed cards often keep the exact outer permalink in a descendant and
        // its feedback target on a nearby ancestor. Carry the match upward so
        // a cold feed card resolves the same ID that the post popup hydrates.
        const feedbackValues = [
          value.feedback?.id,
          value.feedback?.__ref,
          value.feedback_id,
          value.feedback_context?.feedback_target_with_context?.id,
          value.feedback_context?.feedback_target_with_context?.__ref,
          value.subscription_target_id
        ];
        for (const feedback of feedbackValues) {
          if (typeof feedback !== "string") continue;
          addMatch(
            decodeFeedbackCandidate(feedback) || feedbackFromPostID(feedback),
            1200 - targetDistance * 35
          );
        }

        const postID = value.post_id || value.top_level_post_id ||
          decodeStoryOpaquePostID(value.id || "");
        addMatch(feedbackFromPostID(postID), 900 - targetDistance * 35);
      }

      return targetDistance;
    }
    roots.forEach(root => walk(root));
    const rankedMatches = [...matches.values()]
      .sort((a, b) => b.score - a.score);
    if (!rankedMatches.length) return null;
    if (rankedMatches[1]?.score === rankedMatches[0].score) return null;
    return rankedMatches[0].candidate;
  }

  function extractCorrelatedFeedbackTargets(html, permalink) {
    if (typeof html !== "string" || !html || !permalink) return [];

    const media = mediaTargetFromPermalink(permalink);
    const mediaID = media?.postID || "";
    if (!mediaID || !html.includes(mediaID)) return [];

    const ranked = new Map();
    const add = (candidate, score, source) => {
      if (!candidate?.feedbackID || !candidate.postID || candidate.postID === mediaID) return;
      const previous = ranked.get(candidate.feedbackID);
      if (!previous || score > previous.score) {
        ranked.set(candidate.feedbackID, { ...candidate, score, source });
      }
    };

    const occurrences = [];
    for (let at = html.indexOf(mediaID); at >= 0 && occurrences.length < 80;
         at = html.indexOf(mediaID, at + mediaID.length)) {
      occurrences.push(at);
    }

    for (const center of occurrences) {
      const left = Math.max(0, center - 6000);
      const right = Math.min(html.length, center + 6000);
      const windowText = html.slice(left, right);
      const localCenter = center - left;

      const patterns = [
        { rx: /"feedback_id"\s*:\s*"([0-9A-Za-z+/=_-]{12,})"/g, weight: 120, encoded: true },
        { rx: /"top_level_post_id"\s*:\s*"?(\d{8,})"?/g, weight: 110 },
        { rx: /"subscription_target_id"\s*:\s*"?(\d{8,})"?/g, weight: 105 },
        { rx: /"post_id"\s*:\s*"?(\d{8,})"?/g, weight: 100 },
        { rx: /"story_fbid"\s*:\s*\[?"?(\d{8,})"?\]?/g, weight: 95 }
      ];

      for (const pattern of patterns) {
        for (const match of windowText.matchAll(pattern.rx)) {
          const distance = Math.abs((match.index || 0) - localCenter);
          const candidate = pattern.encoded
            ? decodeFeedbackCandidate(match[1])
            : feedbackFromPostID(match[1]);
          add(candidate, pattern.weight - Math.min(60, distance / 100), "media-html-correlated");
        }
      }

      for (const match of windowText.matchAll(/ZmVlZGJhY2s6[0-9A-Za-z+/=_-]{12,}/g)) {
        const distance = Math.abs((match.index || 0) - localCenter);
        add(decodeFeedbackCandidate(match[0]), 90 - Math.min(60, distance / 100), "media-html-feedback");
      }
    }

    return [...ranked.values()]
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map(({ score, ...candidate }) => candidate);
  }

  function extractOuterFeedbackTargetsForMediaHTML(html, permalink) {
    if (typeof html !== "string" || !html || !permalink) return [];
    const mediaID = mediaTargetFromPermalink(permalink)?.postID || "";
    if (!mediaID || !html.includes(mediaID)) return [];

    const roots = [];
    try { roots.push(JSON.parse(html)); } catch (_) {}
    for (const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
      try { roots.push(JSON.parse(match[1])); } catch (_) {}
    }

    const ranked = new Map();
    const add = (candidate, distance) => {
      if (!candidate?.feedbackID || !candidate.postID || candidate.postID === mediaID) return;
      const score = 1000 - distance * 25;
      const previous = ranked.get(candidate.feedbackID);
      if (!previous || score > previous.score) {
        ranked.set(candidate.feedbackID, {
          ...candidate,
          score,
          source: "cold-context-outer-media-ancestor"
        });
      }
    };

    let visited = 0;
    function walk(value, insideAttachedStory = false, depth = 0) {
      if (value === null || value === undefined || depth > 60 || visited > 120000) {
        return Infinity;
      }
      if (typeof value === "string" || typeof value === "number") {
        return String(value).includes(mediaID) ? 0 : Infinity;
      }
      if (typeof value !== "object") return Infinity;
      visited++;

      let mediaDistance = Infinity;
      for (const [key, child] of Object.entries(value)) {
        const childInsideAttached = insideAttachedStory ||
          key === "attached_story" || key === "attached_story_context";
        const childDistance = walk(child, childInsideAttached, depth + 1);
        if (Number.isFinite(childDistance)) {
          mediaDistance = Math.min(mediaDistance, childDistance + 1);
        }
      }

      // Let a media match travel out through attached_story, but never accept
      // the embedded story's own feedback. The first eligible ancestors are
      // the outer reshare objects whose share count the user clicked.
      if (Number.isFinite(mediaDistance) && !insideAttachedStory) {
        for (const feedback of [
          value.feedback?.id,
          value.feedback?.__ref,
          value.feedback_id,
          value.feedback_context?.feedback_target_with_context?.id,
          value.feedback_context?.feedback_target_with_context?.__ref,
          value.subscription_target_id
        ]) {
          if (typeof feedback !== "string") continue;
          add(decodeFeedbackCandidate(feedback) || feedbackFromPostID(feedback), mediaDistance);
        }
        const postID = value.post_id || value.top_level_post_id ||
          decodeStoryOpaquePostID(value.id || "");
        add(feedbackFromPostID(postID), mediaDistance + 2);
      }
      return mediaDistance;
    }

    roots.forEach(root => walk(root));
    return [...ranked.values()]
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map(({ score, ...candidate }) => candidate);
  }

  function extractFeedbackTargetsForPost(html, postID) {
    postID = String(postID || "");
    if (typeof html !== "string" || !html || !/^\d{8,}$/.test(postID) || !html.includes(postID)) {
      return [];
    }

    const targets = new Map();
    const add = raw => {
      const candidate = decodeFeedbackCandidate(raw);
      if (!candidate?.feedbackID || candidate.postID !== postID) return;
      targets.set(candidate.feedbackID, {
        ...candidate,
        source: "post-html-feedback"
      });
    };

    let occurrences = 0;
    for (let center = html.indexOf(postID); center >= 0 && occurrences < 60;
         center = html.indexOf(postID, center + postID.length), occurrences++) {
      const nearby = html.slice(Math.max(0, center - 7000), Math.min(html.length, center + 7000));
      for (const match of nearby.matchAll(/"feedback_id"\s*:\s*"([0-9A-Za-z+/=_-]{12,})"/g)) {
        add(match[1]);
      }
      for (const match of nearby.matchAll(/ZmVlZGJhY2s6[0-9A-Za-z+/=_-]{12,}/g)) {
        add(match[0]);
      }
    }

    return [...targets.values()].slice(0, 6);
  }

  async function resolveFeedbackFromPageWorld(
    root,
    shareMarker = null,
    expectedReelID = ""
  ) {
    if (!(root instanceof HTMLElement) && !(shareMarker instanceof HTMLElement)) {
      return null;
    }

    const resolveKey =
      `fbvr-${Date.now()}-${Math.random().toString(36).slice(2)}`;

    try {
      if (shareMarker instanceof HTMLElement) {
        shareMarker.setAttribute("data-fbvr-resolve-key", resolveKey);
      }

      if (root instanceof HTMLElement) {
        root.setAttribute("data-fbvr-resolve-root-key", resolveKey);
      }

      const resolved = await bridgeRequest(
        "RESOLVE_DOM_TARGET",
        {
          resolveKey,
          expectedReelID: String(expectedReelID || "")
        },
        5000
      );

      if (
        resolved?.feedbackID &&
        resolved?.postID
      ) {
        return {
          feedbackID: resolved.feedbackID,
          postID: resolved.postID,
          permalink: resolved.permalink || "",
          source: resolved.source || "page-world-react",
          fallbackTargets: (resolved.alternatives || []).filter(candidate =>
            candidate?.feedbackID && candidate.feedbackID !== resolved.feedbackID
          )
        };
      }

      if (resolved?.permalinkHint) {
        try {
          const response = await fetch(resolved.permalinkHint, {
            method: "GET",
            credentials: "include",
            cache: "no-store",
            headers: { "Accept": "text/html" }
          });
          if (response.ok) {
            const permalink = canonicalPostPermalink(
              response.url || resolved.permalinkHint
            );
            const parsed = extractExactPostIDFromPermalinkHTML(
              await response.text(),
              permalink
            );
            if (parsed) {
              return {
                ...parsed,
                permalink,
                source: "page-world-outer-permalink-hint"
              };
            }
          }
        } catch (_) {}
      }

      return null;
    } catch (error) {
      DEBUG && console.debug("[FBVR] page-world target resolver failed", error);
      return null;
    } finally {
      if (
        shareMarker instanceof HTMLElement &&
        shareMarker.getAttribute("data-fbvr-resolve-key") === resolveKey
      ) {
        shareMarker.removeAttribute("data-fbvr-resolve-key");
      }

      if (
        root instanceof HTMLElement &&
        root.getAttribute("data-fbvr-resolve-root-key") === resolveKey
      ) {
        root.removeAttribute("data-fbvr-resolve-root-key");
      }
    }
  }

  function targetWithFallbackDiscovery(primary, root, shareMarker, permalink) {
    const fallbackTargets = [];
    const add = candidate => {
      if (!candidate?.feedbackID || candidate.feedbackID === primary.feedbackID) return;
      if (fallbackTargets.some(item => item.feedbackID === candidate.feedbackID)) return;
      fallbackTargets.push(candidate);
    };

    let fallbackPromise = null;
    const loadFallbackTargets = () => {
      if (fallbackPromise) return fallbackPromise;
      const discovery = Promise.allSettled([
        resolveFeedbackFromPageWorld(root, shareMarker),
        fetch(permalink, {
          method: "GET",
          credentials: "include",
          cache: "no-store",
          headers: { "Accept": "text/html" }
        }).then(response => response.ok ? response.text() : "")
      ]).then(results => {
        const resolved = results[0].status === "fulfilled" ? results[0].value : null;
        if (resolved) {
          add(resolved);
          for (const candidate of resolved.fallbackTargets || []) add(candidate);
        }

        const html = results[1].status === "fulfilled" ? results[1].value : "";
        const structuredTarget = extractExactPostIDFromPermalinkHTML(html, permalink);
        if (structuredTarget) {
          add({
            ...structuredTarget,
            permalink,
            source: "post-permalink-structured-html"
          });
        }
        for (const candidate of extractFeedbackTargetsForPost(html, primary.postID)) add(candidate);
        return fallbackTargets;
      });
      fallbackPromise = Promise.race([
        discovery,
        new Promise(resolve => setTimeout(() => resolve(fallbackTargets), 7000))
      ]);
      return fallbackPromise;
    };

    return {
      ...primary,
      fallbackTargets,
      fallbackTargetsLoader: loadFallbackTargets
    };
  }

  async function resolveActiveReelFromPageWorld(root, shareMarker = null) {
    if (!(root instanceof HTMLElement) && !(shareMarker instanceof HTMLElement)) {
      return null;
    }

    const resolveKey =
      `fbvr-active-reel-${Date.now()}-${Math.random().toString(36).slice(2)}`;

    try {
      if (shareMarker instanceof HTMLElement) {
        shareMarker.setAttribute("data-fbvr-resolve-key", resolveKey);
      }

      if (root instanceof HTMLElement) {
        root.setAttribute("data-fbvr-resolve-root-key", resolveKey);
      }

      const resolved = await bridgeRequest(
        "RESOLVE_ACTIVE_REEL",
        { resolveKey }
      );

      if (
        resolved?.feedbackID &&
        resolved?.postID
      ) {
        return {
          feedbackID: resolved.feedbackID,
          postID: resolved.postID,
          permalink: resolved.permalink || "",
          reelID: resolved.reelID || "",
          source: resolved.source || "active-reel-page-world"
        };
      }

      return null;
    } catch (error) {
      DEBUG && console.debug("[FBVR] active Reel resolver failed", error);
      return null;
    } finally {
      if (
        shareMarker instanceof HTMLElement &&
        shareMarker.getAttribute("data-fbvr-resolve-key") === resolveKey
      ) {
        shareMarker.removeAttribute("data-fbvr-resolve-key");
      }

      if (
        root instanceof HTMLElement &&
        root.getAttribute("data-fbvr-resolve-root-key") === resolveKey
      ) {
        root.removeAttribute("data-fbvr-resolve-root-key");
      }
    }
  }


  async function resolveReelPostFromFreshHTML(reelID) {
    reelID = String(reelID || "");

    if (!/^\d{6,}$/.test(reelID)) {
      return null;
    }

    const reelURL =
      `${location.origin}/reel/${reelID}`;

    let response;
    let html;

    try {
      response = await fetch(reelURL, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
        headers: {
          "Accept": "text/html"
        }
      });

      if (!response.ok) {
        return null;
      }

      html = await response.text();
    } catch (error) {
      DEBUG && console.debug(
        "[FBVR] fresh Reel HTML fetch failed",
        {
          reelID,
          message: String(error?.message || error)
        }
      );
      return null;
    }

    if (!html || !html.includes(reelID)) {
      return null;
    }

    const parsed = extractExactPostIDFromPermalinkHTML(html, reelURL);
    return parsed ? { ...parsed, permalink: reelURL, reelID, source: "reel-structured-html" } : null;
  }

  async function detectFeedbackID(root, shareMarker = null) {
    if (!(root instanceof HTMLElement)) return null;
    if (!isReelRoute() && shareMarker) {
      root = findPostRoot(shareMarker);
      if (!root) {
        // shareMarker.setAttribute("data-fbvr-resolution", "missing-post-root");
        return null;
      }
      // shareMarker.setAttribute("data-fbvr-resolution", "checking-post-id");
    }

    // FULL-SCREEN REEL RESOLUTION:
    //
    // The user's diagnostic proved that Facebook can expose the exact current
    // Reel Story object even when feedback_id/post_id/subscription_target_id
    // are temporarily absent. The reliable correlation key is the CURRENT
    // /reel/<videoID> route plus the matching opaque Story ID.
    //
    // Do this for EVERY full-screen Reel route, not only when our SPA flag says
    // the Reel was entered from Feed. Facebook can replace/recreate route
    // containers in ways that make a content-script-local navigation flag
    // unreliable. The exact Reel-ID correlation itself is safe and specific.
    if (isReelRoute()) {
      // Facebook can reuse the SAME full-screen Reel route/rail while the user
      // swipes to the next Reel. In that state location.pathname can still
      // describe the FIRST Reel, so resolve the Reel currently attached to the
      // clicked visible action rail before trusting the URL.
      let activeReelResolved =
        await resolveActiveReelFromPageWorld(
          root,
          shareMarker
        );

      // Immediately after a swipe, Facebook can update the playing video before
      // attaching the new Reel's Story object. Retry briefly first.
      if (!activeReelResolved) {
        for (const delay of [80, 180]) {
          await new Promise(resolve => setTimeout(resolve, delay));

          activeReelResolved =
            await resolveActiveReelFromPageWorld(
              root,
              shareMarker
            );

          if (activeReelResolved) break;
        }
      }

      if (activeReelResolved) {
        DEBUG && console.debug(
          "[FBVR] resolved active visible Reel",
          {
            reelID: activeReelResolved.reelID,
            postID: activeReelResolved.postID,
            source: activeReelResolved.source
          }
        );

        return activeReelResolved;
      }

      const currentReelID =
        (
          String(location.pathname || "")
            .match(/^\/reel\/(\d{6,})(?:[/?#]|$)/i) ||
          []
        )[1] ||
        "";

      if (currentReelID) {
        // KEY SWIPE FALLBACK:
        //
        // Facebook's live React tree may still lack the new Reel's outer Story
        // ID immediately after a swipe. A normal GET of the current Reel URL
        // already contains the correct post_id, so recover it without forcing
        // the browser/page to refresh.
        const freshHTMLResolved =
          await resolveReelPostFromFreshHTML(
            currentReelID
          );

        if (freshHTMLResolved) {
          return freshHTMLResolved;
        }

        // If the fresh HTML route is unavailable for a particular Facebook
        // build, retain the existing exact page-world Reel resolver.
        if (fbvrReelEnteredViaSpa) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }

        let reelResolved = null;

        // Primary path: page-world global exact-Reel resolver. It does not
        // depend on the clicked Share/button DOM node surviving Facebook's
        // transition/reconciliation.
        try {
          reelResolved = await bridgeRequest(
            "RESOLVE_CURRENT_REEL",
            { expectedReelID: currentReelID }
          );
        } catch (_) {
          reelResolved = null;
        }

        // Fallback: retain the marked-root page-state resolver.
        if (!reelResolved?.feedbackID || !reelResolved?.postID) {
          reelResolved =
            await resolveFeedbackFromPageWorld(
              root,
              shareMarker,
              currentReelID
            );
        }

        if (reelResolved?.feedbackID && reelResolved?.postID) {
          DEBUG && console.debug(
            "[FBVR] resolved exact current Reel",
            {
              reelID: currentReelID,
              postID: reelResolved.postID,
              source: reelResolved.source
            }
          );

          return reelResolved;
        }

        DEBUG && console.debug(
          "[FBVR] exact current Reel correlation unavailable; using normal fallback",
          { reelID: currentReelID }
        );
      }
    }

    const localPermalink = findPermalink(root);
    const nestedSharedStory = hasNestedSharedStory(root, shareMarker);
    // A reshare can contain the original post's photo/video URL outside the
    // exact attached-story node. Never let that media identity outrank the
    // outer shared post.
    const localMedia = nestedSharedStory
      ? null
      : localMediaTarget(root, localPermalink);
    if (localMedia) {
      const fallbackTargets = [];
      const addFallback = candidate => {
        if (!candidate?.feedbackID || candidate.feedbackID === localMedia.feedbackID) return;
        if (fallbackTargets.some(item => item.feedbackID === candidate.feedbackID)) return;
        fallbackTargets.push(candidate);
      };

      // Discover slower alternatives in parallel while the primary media
      // query starts. Most posts never need to wait for either operation.
      const pageURL = canonicalPostPermalink(location.href);
      const shouldFetchPage = pageURL && pageURL !== canonicalPostPermalink(localPermalink);
      const fallbackDiscovery = Promise.allSettled([
        (async () => {
          const immediate = await resolveFeedbackFromPageWorld(root, shareMarker);
          if (immediate?.feedbackID && immediate.postID) return immediate;
          try {
            await warmColdPostIdentity(root);
          } catch (_) {}
          const warmed = await resolveFeedbackFromPageWorld(root, shareMarker);
          if (warmed?.feedbackID && warmed.postID) return warmed;
          return null;
        })(),
        fetch(localPermalink, {
          method: "GET",
          credentials: "include",
          cache: "no-store",
          headers: { "Accept": "text/html" }
        }).then(async response => response.ok ? response.text() : ""),
        shouldFetchPage
          ? fetch(pageURL, {
              method: "GET",
              credentials: "include",
              cache: "no-store",
              headers: { "Accept": "text/html" }
            }).then(async response => response.ok ? response.text() : "")
          : Promise.resolve("")
      ]).then(results => {
        const scopedPageTarget = results[0].status === "fulfilled"
          ? results[0].value
          : null;
        if (scopedPageTarget) addFallback(scopedPageTarget);

        const permalinkHTML = results[1].status === "fulfilled"
          ? results[1].value
          : "";
        if (permalinkHTML) {
          const structuredTarget = extractExactPostIDFromPermalinkHTML(
            permalinkHTML, localPermalink
          );
          if (structuredTarget) {
            addFallback({
              ...structuredTarget,
              permalink: localPermalink,
              source: "local-media-structured-html"
            });
          }
          for (const correlatedTarget of extractCorrelatedFeedbackTargets(
            permalinkHTML, localPermalink
          )) addFallback(correlatedTarget);
        }

        const pageHTML = results[2].status === "fulfilled"
          ? results[2].value
          : "";
        if (pageHTML) {
          for (const correlatedTarget of extractCorrelatedFeedbackTargets(
            pageHTML, localPermalink
          )) {
            addFallback({
              ...correlatedTarget,
              source: "feed-page-media-correlation"
            });
          }
        }
        return fallbackTargets;
      });
      const fallbackTargetsPromise = Promise.race([
        fallbackDiscovery,
        new Promise(resolve => setTimeout(() => resolve(fallbackTargets), 7000))
      ]);

      return {
        ...localMedia,
        permalink: localPermalink,
        source: "local-media-permalink",
        fallbackTargets,
        fallbackTargetsPromise
      };
    }
    if (localPermalink && /\/posts\/|\/permalink|story_fbid=/i.test(localPermalink)) {
      const exact = exactPostFromPermalink(localPermalink);
      if (exact) return targetWithFallbackDiscovery(
        { ...exact, permalink: localPermalink, source: "local-header-permalink" },
        root,
        shareMarker,
        localPermalink
      );
    }

    // For an opaque outer reshare permalink, the page-world candidate can be
    // the embedded original when Facebook omits attached_story in its React
    // shape. Resolve the visible outer permalink first in this specific case.
    if (nestedSharedStory && localPermalink && /\/(?:posts|permalink)\/pfbid|\/share\//i.test(localPermalink)) {
      try {
        const response = await fetch(localPermalink, {
          method: "GET",
          credentials: "include",
          cache: "no-store",
          headers: { "Accept": "text/html" }
        });
        if (response.ok) {
          const html = await response.text();
          const parsed = extractExactPostIDFromPermalinkHTML(
            html,
            canonicalPostPermalink(response.url || localPermalink)
          );
          if (parsed) {
            return {
              ...parsed,
              permalink: localPermalink,
              source: "outer-reshare-permalink"
            };
          }
        }
      } catch (_) {}
    }

    // 0. Primary path: Page-world React Fiber tree inspection
    // Resolves component Fiber props directly from the page realm, 100% language-independent.
    let pageWorldResolved =
      await resolveFeedbackFromPageWorld(root, shareMarker);

    if (!pageWorldResolved?.feedbackID || !pageWorldResolved?.postID) {
      // Non-media cold cards need the same timestamp hydration as media cards.
      // Retry only within this clicked card, then re-read its permalink below.
      try {
        await warmColdPostIdentity(root);
      } catch (_) {}
      pageWorldResolved = await resolveFeedbackFromPageWorld(root, shareMarker);
    }

    if (pageWorldResolved?.feedbackID && pageWorldResolved?.postID) {
      // A Relay story ID can look like a valid numeric feedback target while
      // CometResharesDialogQuery rejects it. Keep the fast page-world result,
      // but attach fresh permalink discovery so LOAD_INITIAL can recover the
      // exact feedback ID instead of ending with a generic load error.
      if (localPermalink) {
        return targetWithFallbackDiscovery(
          {
            ...pageWorldResolved,
            permalink: localPermalink
          },
          root,
          shareMarker,
          localPermalink
        );
      }
      return pageWorldResolved;
    }

    // 1. Exact top-level header permalink.
    // Resolving the header permalink ensures that on a reshared post,
    // the outer post's permalink is resolved rather than grabbing the embedded original post's token.
    const permalink = findPermalinkAcrossPostScopes(root);

    if (permalink) {
      const reelMatch = permalink.match(/\/reels?\/(\d{6,})/i);
      if (reelMatch) {
        try {
          const reelResolved = await resolveReelPostFromFreshHTML(reelMatch[1]);
          if (reelResolved) {
            return {
              ...reelResolved,
              permalink,
              source: "reel-fresh-html"
            };
          }
        } catch (_) {}
      }

      const exact = exactPostFromPermalink(permalink);

      if (exact) {
        DEBUG && console.debug("[FBVR] resolved exact numeric permalink", {
          permalink,
          postID: exact.postID
        });

        return targetWithFallbackDiscovery(
          { ...exact, permalink, source:"numeric-permalink" },
          root,
          shareMarker,
          permalink
        );
      }

      // pfbid / share shortlink / photo posts fetch the permalink HTML to recover the numeric ID.
      try {
        const response = await fetch(permalink, {
          method: "GET",
          credentials: "include",
          cache: "no-store",
          headers: { "Accept":"text/html" }
        });

        const html = await response.text();
        const parsed = extractExactPostIDFromPermalinkHTML(
          html,
          canonicalPostPermalink(response.url || permalink)
        );

        if (parsed) {
          DEBUG && console.debug("[FBVR] resolved exact post", {
            permalink,
            postID: parsed.postID
          });
          return {
            ...parsed,
            permalink,
            source:"header-permalink"
          };
        }
      } catch (e) {
        DEBUG && console.warn("[FBVR] permalink fetch failed", e);
      }
    }

    // 1b. Wide ancestor scan fallback for Reel/post links.
    // On Search pages the resolved root can be very small (just the action bar wrapper)
    // and findPermalinkAcrossPostScopes may fail to find the Reel link.
    // Scan ancestors directly for any post/reel/video link.
    if (!permalink) {
      function isValidWideScanLink(a) {
        if (!(a instanceof HTMLElement)) return false;
        const href = a.href || "";
        if (!href) return false;
        // Skip notification links
        if (/notif_id=|notif_t=|ref=notif/i.test(href)) return false;
        // Skip avatar / profile picture albums
        if (/[?&]set=(?:ecbf\.|p\.|pb\.)/i.test(href)) return false;
        // Skip comment links
        if (/comment_id=|reply_comment_id=/i.test(href)) return false;
        // Skip links inside navigation, banner, or notification areas
        if (a.closest('[role="navigation"], [role="banner"], [aria-label*="notification" i], [aria-label*="Notifications" i], [data-pagelet="NotificationsFlyout"]')) return false;
        return true;
      }

      // Two-pass scan: first look for Reel links (highest priority), then other post links
      const reelSelector = 'a[href*="/reel/"], a[href*="/reels/"]';
      const postSelector = 'a[href*="/posts/"], a[href*="/videos/"], a[href*="/watch?"], a[href*="/watch/?"], a[href*="story_fbid="], a[href*="/permalink/"], a[href*="/share/"]';

      for (const pass of ["reel", "post"]) {
        const selector = pass === "reel" ? reelSelector : postSelector;
        let scanEl = (shareMarker || root);
        for (let depth = 0; scanEl && depth < 30; depth++, scanEl = scanEl.parentElement) {
          if (!(scanEl instanceof HTMLElement)) continue;
          if (!root.contains(scanEl)) break;
          if (scanEl.matches?.('body, html, #mount_0_0, [role="navigation"], [role="banner"]')) break;

          // If this ancestor has multiple share buttons, we've gone too wide
          const shareCount = scanEl.querySelectorAll('[data-ad-rendering-role="share_button"]').length;
          if (shareCount > 3) break;

          const links = scanEl.querySelectorAll(selector);
          for (const a of links) {
            if (!isValidWideScanLink(a)) continue;
            const href = canonicalPostPermalink(a.href);

            if (pass === "reel") {
              const reelMatch = href.match(/\/reels?\/(\d{6,})/i);
              if (reelMatch) {
                try {
                  const reelResolved = await resolveReelPostFromFreshHTML(reelMatch[1]);
                  if (reelResolved) {
                    return { ...reelResolved, permalink: href, source: "wide-scan-reel" };
                  }
                } catch (_) {}
              }
            } else {
              const exact = exactPostFromPermalink(href);
              if (exact) {
                return { ...exact, permalink: href, source: "wide-scan-permalink" };
              }
              if (/\/posts\/|\/permalink|story_fbid=|\/share\//i.test(href)) {
                try {
                  const response = await fetch(href, {
                    method: "GET", credentials: "include",
                    cache: "no-store", headers: { "Accept": "text/html" }
                  });
                  const fetchedHtml = await response.text();
                  const parsed = extractExactPostIDFromPermalinkHTML(
                    fetchedHtml,
                    canonicalPostPermalink(response.url || href)
                  );
                  if (parsed) {
                    return { ...parsed, permalink: href, source: "wide-scan-fetch" };
                  }
                } catch (_) {}
              }
            }
          }
        }
      }

      // 1c. innerHTML Reel URL scan fallback.
      let htmlScanEl = (shareMarker || root);
      for (let depth = 0; htmlScanEl && depth < 25; depth++, htmlScanEl = htmlScanEl.parentElement) {
        if (!(htmlScanEl instanceof HTMLElement)) continue;
        if (!root.contains(htmlScanEl)) break;
        if (htmlScanEl.matches?.('body, html, #mount_0_0, [role="navigation"], [role="banner"]')) break;

        const shareCount = htmlScanEl.querySelectorAll('[data-ad-rendering-role="share_button"]').length;
        if (shareCount > 3) break;

        const outerHtml = htmlScanEl.outerHTML || "";
        if (outerHtml.length < 100) continue;

        // Look for /reel/<digits> patterns anywhere in the HTML
        const reelMatches = [...outerHtml.matchAll(/\/reel\/(\d{8,})/gi)];
        if (reelMatches.length > 0) {
          const reelIDs = [...new Set(reelMatches.map(m => m[1]))];

          for (const reelID of reelIDs) {
            try {
              const reelResolved = await resolveReelPostFromFreshHTML(reelID);
              if (reelResolved) {
                return {
                  ...reelResolved,
                  permalink: `${location.origin}/reel/${reelID}`,
                  source: "html-scan-reel"
                };
              }
            } catch (_) {}
          }
        }
      }
    }

    // 2. Direct feedback id in this exact post card (excluding nested attached stories).
    let domScanTarget = root.cloneNode(true);
    const innerArticles = domScanTarget.querySelectorAll(
      '[data-ad-rendering-role="attached_story"]'
    );
    for (const inner of innerArticles) {
      inner.remove();
    }
    for (const m of (domScanTarget.innerHTML || "").matchAll(/ZmVlZGJhY2s6[0-9A-Za-z+/=]{8,}/g)) {
      const parsed = decodeFeedbackCandidate(m[0]);
      if (parsed) return { ...parsed, source:"direct-dom" };
    }

    // 3. Public-group fallback: scan this post scope for an exact numeric
    // group-post URL. This is intentionally restricted to /groups/.../posts/
    // so attachment/profile links cannot be mistaken for the outer post.
    for (const a of root.querySelectorAll('a[href]')) {
      const href = canonicalPostPermalink(a.href || "");
      if (!/\/groups\/[^/?#]+\/posts\/\d{8,}(?:[/?#]|$)/i.test(href)) continue;

      const parsed = exactPostFromPermalink(href);
      if (parsed) {
        return {
          ...parsed,
          permalink: href,
          source:"group-post-link-fallback"
        };
      }
    }

    // 4. Only very strong top-level numeric fields as fallback.
    const html = domScanTarget.innerHTML || "";
    const strongPatterns = [
      /"post_id"\s*:\s*"?(\d{8,})"?/,
      /"top_level_post_id"\s*:\s*"?(\d{8,})"?/,
      /"story_fbid"\s*:\s*\[?"?(\d{8,})"?\]?/,
      /"video_id"\s*:\s*"(\d{8,})"/,
      /"feedback_target_id"\s*:\s*"([0-9_]{8,})"/
    ];

    for (const rx of strongPatterns) {
      const m = html.match(rx);
      if (m) {
        const raw = m[1];
        if (raw.includes("_")) {
          const postID = raw.split("_").pop();
          return { postID, feedbackID: btoa(`feedback:${raw}`), source: "strong-numeric-fallback" };
        }
        return {
          ...feedbackFromPostID(raw),
          source:"strong-numeric-fallback"
        };
      }
    }

    // 5. Direct DOM media check fallback (Only when no post permalink was found)
    if (root instanceof HTMLElement) {
      const mediaLinks = [...root.querySelectorAll('a[href*="photo.php?fbid="], a[href*="/photo/?fbid="], a[href*="/photos/"], a[href*="/watch"], a[href*="/videos/"]')];
      for (const a of mediaLinks) {
        if (!isPostMediaAttachmentAnchor(a)) continue;
        const h = a.href || "";
        const m = h.match(/[?&]fbid=(\d{8,})/i) ||
                  h.match(/\/photos\/[^/?#]+\/(\d{8,})/i) ||
                  h.match(/[?&]v=(\d{8,})/i) ||
                  h.match(/\/videos\/(\d{8,})/i);
        if (m) {
          DEBUG && console.debug("[FBVR] resolved exact media attachment link", { mediaID: m[1], href: h });
          const mediaTarget = feedbackFromPostID(m[1]);
          return directMediaTargetWithColdRecovery(
            mediaTarget,
            root,
            shareMarker,
            canonicalPostPermalink(h)
          );
        }
      }
    }

    // 6. Direct photo / watch route URL fallback
    const currentPath = String(location.pathname || "").toLowerCase();
    if (currentPath.startsWith("/photo")) {
      const m = location.search.match(/[?&]fbid=(\d{8,})/i) || location.pathname.match(/\/photos\/[^/?#]+\/(\d{8,})/i);
      if (m) {
        // The fbid in the URL is the photo/media file ID, NOT the story post ID.
        // Fetch the current page HTML and extract the real story post ID from
        // Facebook's preloaded Relay data / server-rendered JSON.
        try {
          const photoURL = location.href;
          DEBUG && console.debug("[FBVR] photo-route: fetching page HTML to resolve story post ID", { photoID: m[1], url: photoURL });
          const response = await fetch(photoURL, {
            method: "GET",
            credentials: "include",
            cache: "no-store",
            headers: { "Accept": "text/html" }
          });
          const html = await response.text();
          const parsed = extractExactPostIDFromPermalinkHTML(html, photoURL);
          if (parsed) {
            DEBUG && console.debug("[FBVR] photo-route: resolved real story post ID from HTML", {
              photoFbid: m[1],
              resolvedPostID: parsed.postID
            });
            return {
              ...parsed,
              permalink: photoURL,
              source: "photo-route-html-resolved"
            };
          }
        } catch (e) {
          DEBUG && console.warn("[FBVR] photo-route: HTML fetch failed", e);
        }
        // Ultimate fallback: use the raw photo fbid (may not have shares)
        DEBUG && console.debug("[FBVR] resolved from photo route URL fallback (raw fbid)", { photoID: m[1] });
        return { ...feedbackFromPostID(m[1]), source: "photo-route-fallback" };
      }
    }
    if (currentPath.startsWith("/watch")) {
      const m = location.search.match(/[?&]v=(\d{8,})/i);
      if (m) {
        DEBUG && console.debug("[FBVR] resolved from watch route URL fallback", { videoID: m[1] });
        return { ...feedbackFromPostID(m[1]), source: "watch-route-fallback" };
      }
    }

    // 7. Debug: expose candidate links from the root we actually resolved.
    DEBUG && console.debug("[FBVR] resolve failed", {
      links: [...root.querySelectorAll('a[href]')]
        .map(a => a.href)
        .filter(h => /posts|permalink|story_fbid|pfbid|groups|photo|videos|watch/i.test(h))
        .slice(0, 20)
    });

    return null;
  }

  function isMessengerRoute() {
    const host = String(location.hostname || "").toLowerCase();
    const path = String(location.pathname || "").toLowerCase();

    return (
      host === "messenger.com" ||
      host.endsWith(".messenger.com") ||
      /^\/messages(?:\/|$)/i.test(path) ||
      /^\/messenger(?:\/|$)/i.test(path)
    );
  }

  function isDockedMessengerWindow(el) {
    if (!(el instanceof Element)) return false;
    for (let cur = el; cur && cur !== document.body; cur = cur.parentElement) {
      if (!(cur instanceof HTMLElement)) continue;
      const pagelet = cur.getAttribute("data-pagelet") || "";
      const testid = cur.getAttribute("data-testid") || "";
      // These identify messaging surfaces independently of the UI language.
      if (/^(?:MW|Messenger|ChatTab|ChatTabs)/i.test(pagelet) ||
          /(?:mwchat|chat[_-]?tab|conversation|messenger)/i.test(testid)) return true;
      if (cur.matches('[role="main"], [role="feed"]')) break;
      const rect = cur.getBoundingClientRect();
      if (rect.width < 200 || rect.width > 650 || rect.height < 160 ||
          rect.height > window.innerHeight + 60) continue;
      let fixed = false;
      for (let p = cur; p && p !== document.body; p = p.parentElement) {
        if (getComputedStyle(p).position === "fixed") { fixed = true; break; }
      }
      if (!fixed || Math.abs(window.innerHeight - rect.bottom) > 100) continue;
      // Exclude ordinary post/media dialogs even when they have a comment box.
      if (cur.matches('[data-pagelet*="MediaViewer"], [data-pagelet*="Photo"]')) continue;
      const composer = cur.querySelector('[contenteditable="true"][role="textbox"], [contenteditable="true"][data-lexical-editor="true"], textarea');
      const messages = cur.querySelector('[role="log"], [role="grid"], [data-pagelet^="MW"], a[href*="/messages/t/"], a[href*="messenger.com/t/"]');
      if (!messages) continue;
      if (cur.querySelectorAll('[role="button"], button').length >= 4 &&
          messages) return true;
    }
    return false;
  }

  function isMessengerSurface(el) {
    if (isMessengerRoute()) return true;
    if (!(el instanceof Element)) return false;

    // Exact language-independent marker from Facebook's Messenger Web message
    // rows. The user's inspected bad button sits inside:
    //   data-pagelet="MWMessageRow"
    //
    // Reject message action/reply toolbars immediately instead of relying on
    // geometry or translated aria-label text.
    if (
      el.closest?.(
        '[data-pagelet="MWMessageRow"], ' +
        '[data-pagelet^="MWMessageRow_"]'
      )
    ) {
      return true;
    }

    // Catch docked Messenger chat windows even when Facebook does not expose
    // a useful Messenger/chat aria-label in the current language/build.
    if (isDockedMessengerWindow(el)) return true;

    // Facebook's docked Messenger/chat surfaces are mounted on ordinary
    // facebook.com pages, so URL checks alone are not enough.
    let cur = el;

    for (let depth = 0; cur && depth < 18; depth++, cur = cur.parentElement) {
      const pagelet = String(cur.getAttribute?.("data-pagelet") || "");
      const testid = String(cur.getAttribute?.("data-testid") || "");
      const id = String(cur.id || "");
      const aria = String(cur.getAttribute?.("aria-label") || "");
      const role = String(cur.getAttribute?.("role") || "");

      // Stable-ish semantic names Facebook has used for Messenger surfaces.
      if (
        /(messenger|messaging|mwchat|chat_tab|chattab|chat-tab|conversation)/i.test(pagelet) ||
        /(messenger|messaging|mwchat|chat_tab|chattab|chat-tab|conversation)/i.test(testid) ||
        /^(?:messenger|messaging|mwchat|chat_tab|chattab|chat-tab|conversation)/i.test(id)
      ) {
        return true;
      }

      // Semantic Messenger/chat dialog.
      if (
        role === "dialog" &&
        /(messenger|chat|conversation)/i.test(aria)
      ) {
        return true;
      }

      // Some localized docked chats use only the person's name as the dialog
      // label. The geometry/composer detector above handles those, but repeat
      // the check while walking ancestors so nested attachment/reply controls
      // are also rejected immediately.
      if (
        role === "dialog" &&
        isDockedMessengerWindow(cur)
      ) {
        return true;
      }
    }

    return false;
  }

  function removeMessengerButtons(root = document) {
    const buttons =
      root.querySelectorAll?.(
        ".fbvr-inline-button, .fbvr-action-clone, .fbvr-action-clean, .fbvr-reel-action"
      ) || [];

    for (const button of buttons) {
      if (isMessengerRoute() || isMessengerSurface(button)) {
        button.remove();
      }
    }

    const markers =
      root.querySelectorAll?.(
        '[data-ad-rendering-role="share_button"][data-fbvr-handled]'
      ) || [];

    for (const marker of markers) {
      if (isMessengerRoute() || isMessengerSurface(marker)) {
        delete marker.dataset.fbvrHandled;
      }
    }
  }


  function isReelRoute() {
    const path = String(location.pathname || "").toLowerCase();

    return (
      /^\/reel(?:\/|$)/.test(path) ||
      /^\/reels(?:\/|$)/.test(path) ||
      /^\/watch\/reels(?:\/|$)/.test(path)
    );
  }

  function findReelSurface(marker) {
    if (!(marker instanceof HTMLElement)) return null;
    if (!isReelRoute()) return null;

    // Reels can be rendered as a full-page viewer, a route dialog, or a
    // recycled SPA surface. Prefer an article/dialog that actually owns the
    // current video and this exact Share marker.
    const semantic =
      marker.closest('[role="article"]') ||
      marker.closest('[role="dialog"]');

    if (
      semantic instanceof HTMLElement &&
      semantic.querySelector("video")
    ) {
      return semantic;
    }

    // Otherwise choose the smallest substantial ancestor containing both the
    // current Share marker and a Reel video.
    let cur = marker.parentElement;
    let best = null;

    for (let depth = 0; cur && depth < 20; depth++, cur = cur.parentElement) {
      if (!(cur instanceof HTMLElement)) continue;

      const rect = cur.getBoundingClientRect();
      if (
        rect.width < 280 ||
        rect.height < 300 ||
        rect.height > Math.max(2600, window.innerHeight * 2.5)
      ) {
        continue;
      }

      const videos = cur.querySelectorAll("video").length;
      const shares =
        cur.querySelectorAll('[data-ad-rendering-role="share_button"]').length;

      if (videos >= 1 && shares >= 1 && shares <= 3) {
        best = cur;

        // A compact viewer-size ancestor is preferable to the whole page.
        if (
          rect.width <= Math.max(1000, window.innerWidth * 0.9) &&
          rect.height <= Math.max(1400, window.innerHeight * 1.35)
        ) {
          return cur;
        }
      }
    }

    return best;
  }

  function findReelActionRail(shareAction) {
    if (!(shareAction instanceof HTMLElement)) return null;

    let actionItem = shareAction;
    let rail = shareAction.parentElement;

    for (let depth = 0; rail && depth < 9; depth++) {
      if (!(rail instanceof HTMLElement)) break;

      const railRect = rail.getBoundingClientRect();
      const children = [...rail.children]
        .filter(el => el instanceof HTMLElement)
        .map(el => ({
          el,
          rect: el.getBoundingClientRect()
        }))
        .filter(x =>
          x.rect.width > 10 &&
          x.rect.height > 10 &&
          x.rect.width < 150 &&
          x.rect.height < 110
        );

      const style = getComputedStyle(rail);

      const verticalFlex =
        (style.display === "flex" || style.display === "inline-flex") &&
        (
          style.flexDirection === "column" ||
          style.flexDirection === "column-reverse"
        );

      const centers =
        children.map(x => x.rect.left + x.rect.width / 2);

      const xSpread =
        centers.length
          ? Math.max(...centers) - Math.min(...centers)
          : Infinity;

      const ys =
        children.map(x => x.rect.top + x.rect.height / 2);

      const ySpread =
        ys.length >= 2
          ? Math.max(...ys) - Math.min(...ys)
          : 0;

      const geometricRail =
        children.length >= 3 &&
        children.length <= 9 &&
        xSpread <= 28 &&
        ySpread >= 90;

      // Avoid mistaking the Share item's own icon+count stack for the whole
      // right-side actions rail.
      if (
        railRect.height >= 150 &&
        railRect.width <= 180 &&
        children.length >= 3 &&
        (verticalFlex || geometricRail)
      ) {
        return {
          rail,
          actionItem
        };
      }

      actionItem = rail;
      rail = rail.parentElement;
    }

    return null;
  }


  const REEL_SHARE_PATH_PREFIX =
    "M12.863 3.156A.504.504 0 0 0 12 3.51v4.492";

  function isNativeReelShareSVG(svg) {
    if (!(svg instanceof SVGElement)) return false;

    const path = svg.querySelector("path");
    const d = String(path?.getAttribute("d") || "");

    // Exact native Reel Share arrow supplied from the current Facebook Reel UI.
    // Match a stable prefix instead of Facebook's randomized CSS classes.
    return d.startsWith(REEL_SHARE_PATH_PREFIX);
  }

  function findNativeReelShareItems(root = document) {
    if (!isReelRoute()) return [];

    const seen = new Set();
    const items = [];

    for (const svg of root.querySelectorAll?.('svg[viewBox="0 0 24 24"]') || []) {
      if (!isNativeReelShareSVG(svg)) continue;

      const iconWrapper = svg.parentElement;
      const shareItem = iconWrapper?.parentElement;

      if (!(shareItem instanceof HTMLElement)) continue;
      if (isMessengerSurface(shareItem)) continue;

      const rect = shareItem.getBoundingClientRect();
      const style = getComputedStyle(shareItem);

      if (
        rect.width < 20 ||
        rect.width > 180 ||
        rect.height < 24 ||
        rect.height > 140 ||
        style.display === "none" ||
        style.visibility === "hidden" ||
        Number(style.opacity || 1) <= 0
      ) {
        continue;
      }

      // Facebook retains old Feed/Reel DOM during SPA transitions. Do not
      // inject into a stale action rail that is completely outside the current
      // viewport.
      if (
        rect.bottom < -20 ||
        rect.top > window.innerHeight + 20 ||
        rect.right < -20 ||
        rect.left > window.innerWidth + 20
      ) {
        continue;
      }

      if (seen.has(shareItem)) continue;
      seen.add(shareItem);

      items.push({
        svg,
        iconWrapper,
        shareItem
      });
    }

    items.sort((a, b) => {
      const ar = a.shareItem.getBoundingClientRect();
      const br = b.shareItem.getBoundingClientRect();

      const viewportCenterY = window.innerHeight / 2;
      const ad =
        Math.abs((ar.top + ar.height / 2) - viewportCenterY);
      const bd =
        Math.abs((br.top + br.height / 2) - viewportCenterY);

      return ad - bd;
    });

    return items;
  }

  function findReelRailSlot(shareItem) {
    if (!(shareItem instanceof HTMLElement)) return null;

    // Facebook's current Reel DOM (captured by the user) is:
    //
    // per-action wrapper
    //   └─ action item
    //       ├─ icon wrapper
    //       └─ count wrapper
    //
    // The per-action wrapper is then one sibling in the right-side rail.
    // Walk upward and choose the first ancestor whose parent has several
    // vertically aligned action-like siblings.
    let candidate = shareItem;

    for (let depth = 0; candidate && depth < 6; depth++) {
      const parent = candidate.parentElement;
      if (!(parent instanceof HTMLElement)) break;

      const siblings = [...parent.children]
        .filter(el => el instanceof HTMLElement)
        .map(el => ({
          el,
          rect: el.getBoundingClientRect(),
          svgCount: el.querySelectorAll("svg").length
        }))
        .filter(x =>
          x.rect.width >= 20 &&
          x.rect.width <= 180 &&
          x.rect.height >= 24 &&
          x.rect.height <= 160
        );

      const actionLike = siblings.filter(x => x.svgCount >= 1);

      if (actionLike.length >= 3 && actionLike.length <= 10) {
        const centersX = actionLike.map(x => x.rect.left + x.rect.width / 2);
        const centersY = actionLike.map(x => x.rect.top + x.rect.height / 2);

        const xSpread =
          Math.max(...centersX) - Math.min(...centersX);
        const ySpread =
          Math.max(...centersY) - Math.min(...centersY);

        if (xSpread <= 40 && ySpread >= 80) {
          return {
            rail: parent,
            itemWrapper: candidate
          };
        }
      }

      candidate = parent;
    }

    // Fallback that matches the exact HTML the user supplied:
    // shareItem.parentElement is the per-action wrapper.
    const wrapper = shareItem.parentElement;

    if (
      wrapper instanceof HTMLElement &&
      wrapper.parentElement instanceof HTMLElement
    ) {
      return {
        rail: wrapper.parentElement,
        itemWrapper: wrapper
      };
    }

    return null;
  }


  function syncReelSharersAppearance(
    action,
    nativeMarker,
    nativeShareItem,
    nativeRailItem
  ) {
    if (!(action instanceof HTMLElement)) return;

    const nativeSVG =
      nativeMarker instanceof SVGElement
        ? nativeMarker
        : (
            nativeMarker?.querySelector?.("svg") ||
            nativeShareItem?.querySelector?.("svg") ||
            null
          );

    // Reels are drawn over the media, so the native Share icon is the most
    // reliable source of the active color in both Facebook light and dark
    // themes. This also handles Facebook theme changes without guessing.
    let nativeColor = "";

    if (nativeSVG instanceof SVGElement) {
      nativeColor = getComputedStyle(nativeSVG).color || "";
    }

    if (
      !nativeColor ||
      nativeColor === "rgba(0, 0, 0, 0)"
    ) {
      nativeColor =
        getComputedStyle(nativeShareItem).color ||
        "var(--always-white, #fff)";
    }

    action.style.setProperty(
      "color",
      nativeColor || "var(--always-white, #fff)",
      "important"
    );

    const slot =
      nativeRailItem instanceof HTMLElement
        ? nativeRailItem
        : nativeShareItem;

    if (slot instanceof HTMLElement) {
      const rect = slot.getBoundingClientRect();

      if (rect.width >= 28 && rect.width <= 160) {
        action.style.setProperty(
          "--fbvr-reel-slot-width",
          `${Math.round(rect.width)}px`
        );
      }

      if (rect.height >= 36 && rect.height <= 160) {
        action.style.setProperty(
          "--fbvr-reel-slot-height",
          `${Math.round(rect.height)}px`
        );
      }

      const slotStyle = getComputedStyle(slot);

      action.style.setProperty(
        "--fbvr-reel-slot-margin-top",
        slotStyle.marginTop || "0px"
      );

      action.style.setProperty(
        "--fbvr-reel-slot-margin-bottom",
        slotStyle.marginBottom || "0px"
      );
    }

    // Match the actual native Share glyph dimensions. The user's inspected
    // Reel currently uses a 24x24 SVG.
    if (nativeSVG instanceof SVGElement) {
      const svgRect = nativeSVG.getBoundingClientRect();
      const size = Math.max(
        20,
        Math.min(
          32,
          Math.round(
            Math.max(svgRect.width || 24, svgRect.height || 24)
          )
        )
      );

      action.style.setProperty(
        "--fbvr-reel-icon-size",
        `${size}px`
      );
    }
  }

  function findLiveNativeReelShareForAction(action) {
    if (!(action instanceof HTMLElement)) return null;

    const rail = action.parentElement;
    if (!(rail instanceof HTMLElement)) return null;

    // Facebook often REUSES the Reel action rail while swiping. The custom
    // FBVR button can survive, while the native Share item is replaced with a
    // new DOM node for the next Reel. Never rely on the marker captured when
    // the FBVR button was first created.
    for (const sibling of rail.children) {
      if (!(sibling instanceof HTMLElement)) continue;
      if (sibling === action) continue;

      for (const svg of sibling.querySelectorAll('svg[viewBox="0 0 24 24"]')) {
        if (!isNativeReelShareSVG(svg)) continue;

        const iconWrapper = svg.parentElement;
        const shareItem = iconWrapper?.parentElement;

        if (!(shareItem instanceof HTMLElement)) continue;

        return {
          svg,
          iconWrapper,
          shareItem
        };
      }
    }

    return null;
  }

  function makeReelSharersAction(marker, reelRoot, directShareItem = null) {
    const shareAction =
      directShareItem ||
      marker?.closest?.('[role="button"]') ||
      marker?.parentElement?.closest?.('[role="button"]') ||
      null;

    if (!(shareAction instanceof HTMLElement)) return null;

    const railInfo =
      directShareItem
        ? findReelRailSlot(directShareItem)
        : findReelActionRail(shareAction);

    if (!railInfo?.rail || !railInfo?.itemWrapper && !railInfo?.actionItem) {
      return null;
    }

    const rail = railInfo.rail;
    const actionItem =
      railInfo.itemWrapper ||
      railInfo.actionItem;

    const existing =
      [...rail.children]
        .find(el =>
          el instanceof HTMLElement &&
          el.classList.contains("fbvr-reel-action")
        );

    if (existing) return existing;

    const action = document.createElement("div");
    action.className = "fbvr-reel-action";
    action.setAttribute("role", "button");
    action.setAttribute("tabindex", "0");
    action.setAttribute("aria-label", t("title"));
    action.setAttribute("title", t("title"));

    syncReelSharersAppearance(
      action,
      marker,
      shareAction,
      actionItem
    );

    const icon = document.createElement("div");
    icon.className = "fbvr-reel-action-icon";
    icon.innerHTML = `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm8-1a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM1.8 20c0-4 2.7-6.7 6.2-6.7s6.2 2.7 6.2 6.7v.5H1.8V20Zm12.8.5c.1-.4.1-.8.1-1.2 0-1.9-.6-3.6-1.7-4.9 1-.8 2.2-1.2 3.6-1.2 3.3 0 5.6 2.4 5.6 5.6v1.7h-7.6Z"/>
      </svg>`;

    const label = document.createElement("div");
    label.className = "fbvr-reel-action-label";
    label.textContent = t("sharers");

    action.append(icon, label);

    const open = event => {
      event.preventDefault();
      event.stopPropagation();

      if (
        isMessengerRoute() ||
        isMessengerSurface(marker || shareAction)
      ) {
        return;
      }

      const liveShare =
        findLiveNativeReelShareForAction(action);

      const liveMarker =
        liveShare?.iconWrapper ||
        liveShare?.svg ||
        marker ||
        shareAction;

      const liveShareAction =
        liveShare?.shareItem ||
        shareAction;

      // Keep our appearance synced when Facebook reused this same rail for a
      // newly-swiped Reel.
      if (liveShare) {
        const liveRailInfo =
          findReelRailSlot(liveShare.shareItem);

        syncReelSharersAppearance(
          action,
          liveShare.svg,
          liveShare.shareItem,
          liveRailInfo?.itemWrapper || liveShare.shareItem
        );
      }

      const resolvedRoot =
        findReelSurface(liveShareAction) ||
        findPostRootFromShareMarker(liveMarker) ||
        findReelSurface(action) ||
        reelRoot ||
        findPostRoot(liveShareAction);

      if (resolvedRoot) {
        // Always resolve against the CURRENT native Share item at click time.
        // This prevents a reused FBVR button from holding the first Reel's DOM
        // node in its event-listener closure after the user swipes forward.
        if (fbvrReelEnteredViaSpa) {
          setTimeout(
            () => openModal(resolvedRoot, liveMarker),
            60
          );
        } else {
          openModal(resolvedRoot, liveMarker);
        }
      }
    };

    // Firefox Reel gesture isolation:
    //
    // Facebook listens to pointer/mouse/touch sequences around the Reel viewer
    // to drive its vertical navigation animation. Stopping only the final
    // "click" can be too late. Consume the complete pointer sequence on our
    // custom action so pressing Who Shared cannot look like a Reel gesture.
    const swallowReelPointerEvent = event => {
      event.preventDefault();
      event.stopPropagation();

      if (typeof event.stopImmediatePropagation === "function") {
        event.stopImmediatePropagation();
      }
    };

    for (const eventName of [
      "pointerdown",
      "pointerup",
      "mousedown",
      "mouseup",
      "touchstart",
      "touchend",
      "dragstart"
    ]) {
      action.addEventListener(
        eventName,
        swallowReelPointerEvent,
        {
          capture: true,
          passive: false
        }
      );
    }

    action.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();

      if (typeof event.stopImmediatePropagation === "function") {
        event.stopImmediatePropagation();
      }

      open(event);
    }, true);

    action.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        event.stopPropagation();
        open(event);
      }
    });

    if (actionItem.parentElement === rail) {
      actionItem.insertAdjacentElement("afterend", action);
    } else {
      rail.appendChild(action);
    }

    return action;
  }

  function injectReelSharersButtons(root = document) {
    if (!isReelRoute()) {
      // Facebook is an SPA. If the user leaves Reels while the same DOM is
      // temporarily retained, do not leave Reel-only controls behind.
      root.querySelectorAll?.(".fbvr-reel-action").forEach(el => el.remove());
      return;
    }

    let inserted = false;

    // Primary detector for the current Reel UI:
    // Facebook's Reel Share control has no data-ad-rendering-role and no
    // useful aria-label. Detect the native 24x24 Share SVG by its path.
    for (const item of findNativeReelShareItems(root)) {
      const reelRoot =
        findReelSurface(item.shareItem) ||
        findPostRoot(item.shareItem) ||
        document.body;

      if (!reelRoot) continue;

      if (item.shareItem.dataset.fbvrReelHandled === "1") {
        const railInfo = findReelRailSlot(item.shareItem);
        const existing =
          railInfo?.rail?.querySelector?.(":scope > .fbvr-reel-action");

        if (existing) {
          const railInfo = findReelRailSlot(item.shareItem);

          syncReelSharersAppearance(
            existing,
            item.svg,
            item.shareItem,
            railInfo?.itemWrapper || item.shareItem
          );

          inserted = true;
          continue;
        }

        delete item.shareItem.dataset.fbvrReelHandled;
      }

      const action = makeReelSharersAction(
        item.iconWrapper,
        reelRoot,
        item.shareItem
      );

      if (!action) continue;

      item.shareItem.dataset.fbvrReelHandled = "1";
      inserted = true;
    }

    // Fallback for Reel variants that still expose Facebook's normal semantic
    // Share marker.
    const markers =
      root.querySelectorAll?.(
        '[data-ad-rendering-role="share_button"]'
      ) || [];

    for (const marker of markers) {
      if (!(marker instanceof HTMLElement)) continue;
      if (isMessengerSurface(marker)) continue;

      const reelRoot = findReelSurface(marker);
      if (!reelRoot) continue;

      if (marker.dataset.fbvrReelHandled === "1") {
        if (reelRoot.querySelector(".fbvr-reel-action")) {
          inserted = true;
          continue;
        }
        delete marker.dataset.fbvrReelHandled;
      }

      const action = makeReelSharersAction(marker, reelRoot);
      if (!action) continue;

      marker.dataset.fbvrReelHandled = "1";
      marker.dataset.fbvrHandled = "1";
      inserted = true;
    }

    return inserted;
  }

  function findPostRoot(el) {
    if (!(el instanceof HTMLElement) || isMessengerSurface(el)) return null;
    let best = null;
    let structuralCard = null;
    const controlRect = el.getBoundingClientRect();
    for (let cur = el.parentElement || el; cur; cur = cur.parentElement) {
      if (cur.matches('body, html, [role="main"], [role="feed"], [role="navigation"], [role="banner"], [data-pagelet*="ProfileTimeline"], [data-pagelet*="GroupFeed"]')) break;
      if (cur.matches('[role="article"], [data-pagelet*="FeedUnit"], [data-pagelet*="MediaViewer"], [data-pagelet*="Photo"]')) return cur;
      const shares = [...cur.querySelectorAll('[data-ad-rendering-role="share_button"]')]
        .filter(node => !node.closest('[data-ad-rendering-role="attached_story"]'));
      const articles = [...cur.querySelectorAll('[role="article"]')]
        // Facebook also marks comments/replies as articles. Only articles
        // containing a native post Share control can delimit separate posts.
        .filter(node => !node.parentElement?.closest('[role="article"]') &&
          node.querySelector('[data-ad-rendering-role="share_button"]'));
      if (shares.length > 1 || articles.length > 1) break;
      // Some feed cards have only tracking/profile/media links and no semantic
      // header. Keep the enclosing single-Share card as a last resort, stopping
      // before an ancestor combines neighboring posts. A footer alone cannot
      // qualify: content must extend substantially above the clicked control.
      if (shares.length === 1 &&
          cur.querySelectorAll('[data-ad-rendering-role="share_button"]').length === 1 &&
          cur.querySelector('a[href]')) {
        const rect = cur.getBoundingClientRect();
        if (rect.width >= 200 && rect.height >= 120 &&
            Number.isFinite(controlRect.top) && rect.top <= controlRect.top - 80 &&
            rect.bottom >= controlRect.bottom - 2) structuralCard = cur;
      }
      // Image/link ads and cold feed cards can have no post permalink at all.
      // Resolve their own header and native Share control without requiring
      // video media or a URL that Facebook only hydrates after interaction.
      let headers = [...cur.querySelectorAll('[data-ad-rendering-role="story_header"]')]
        .filter(header => !isNestedSharedContent(header, cur));
      if (!headers.length) {
        headers = [...cur.querySelectorAll('[data-ad-rendering-role="profile_name"], h2, h3, [role="heading"]')]
          .filter(header => !isNestedSharedContent(header, cur) &&
            !header.closest('[role="article"] [role="article"]') &&
            header.querySelector('a[href]'));
        // A profile-name marker can be nested inside the author heading.
        headers = headers.filter(header => !headers.some(other =>
          other !== header && other.contains(header)));
      }
      if (headers.length > 1) break;
      if (shares.length === 1 && headers.length === 1 &&
          !headers[0].contains(el)) return cur;
      // Unhydrated feed timestamps may have only tracking query parameters.
      // Include the header in the resolution scope so the existing warm-up
      // and page-world resolver can run instead of failing at a bare footer.
      if (shares.length === 1 && coldTimestampControl(cur)) return cur;
      const localPostLinks = [...cur.querySelectorAll(
        'a[href*="/posts/"], a[href*="story_fbid="], a[href*="/permalink"], ' +
        'a[href*="/share/"], a[href*="/reel/"], a[href*="/photo"], ' +
        'a[href*="/video"], a[href*="/watch"]'
      )].filter(link => !isNestedSharedContent(link, cur));
      const localPostLink = localPostLinks.find(link =>
        !/[?&](?:comment_id|reply_comment_id)=/i.test(link.href || "")
      );
      if (localPostLink) {
        const outerPostLink = localPostLinks.find(link =>
          !/[?&](?:comment_id|reply_comment_id)=/i.test(link.href || "") &&
          /\/(?:posts|permalink)\/|story_fbid=|\/share\//i.test(link.href || "")
        );
        // A media-only ancestor can be just the attachment/action portion of
        // a reshare. Keep climbing so the outer header and its pfbid React
        // data are included. A real posts/permalink/share URL safely marks
        // the complete outer card.
        if (outerPostLink && shares.length === 1) return cur;
        best = cur;
      } else if (localPostLinks.length && shares.length === 1) {
        // A footer/comment region can contain timestamp URLs whose path points
        // back to the post. They identify a possible card but must never stop
        // the climb before the post header or media attachment is included.
        best = cur;
      }
    }
    return best || structuralCard;
  }

  function accessibleText(el) {
    return [
      el.getAttribute?.("aria-label") || "",
      el.getAttribute?.("title") || "",
      el.textContent || ""
    ].join(" ").replace(/\s+/g," ").trim();
  }

  function isExcludedSurface(el) {
    if (!(el instanceof HTMLElement)) return false;
    if (isMessengerSurface(el)) return true;
    if (el.closest?.('[role="alert"], [role="status"], [aria-label*="Notification" i], [aria-label*="แจ้งเตือน" i], div[data-pagelet*="Notification"], div[data-pagelet*="toast"]')) return true;
    if (el.closest?.('header, [role="banner"], [role="navigation"], div[data-pagelet*="ProfileHeader"], [data-ad-rendering-role="profile_name"], [data-ad-rendering-role="story_header"], div[role="heading"]')) return true;
    return false;
  }

  function explicitShareControl(el) {
    if (!(el instanceof HTMLElement)) return false;
    if (isExcludedSurface(el)) return false;
    if (el.closest(".fbvr-inline-button, .fbvr-action-clean, .fbvr-reel-action")) return false;
    if (
      el.getAttribute?.("data-ad-rendering-role") === "share_button" ||
      el.querySelector?.('[data-ad-rendering-role="share_button"]')
    ) return true;

    // Compact count-only controls can put their accessible name on the icon.
    const iconLabels = [...el.querySelectorAll('svg[aria-label], i[aria-label], img[alt], svg title')]
      .flatMap(icon => [icon.getAttribute("aria-label"), icon.getAttribute("alt"),
        icon.tagName?.toLowerCase() === "title" ? icon.textContent : ""]);
    const labels = [el.getAttribute("aria-label"), el.getAttribute("title"), el.textContent, ...iconLabels]
      .filter(Boolean).map(value => value.replace(/\s+/g, " ").trim().toLowerCase());
    const href = (el.getAttribute?.("href") || "").toLowerCase();

    if (/\/share(?:\/|\.php|\?)/i.test(href)) return true;

    const svgPath = el.querySelector("svg path");
    if (svgPath) {
      const d = String(svgPath.getAttribute("d") || "");
      if (
        d.startsWith("M12.863 3.156") ||
        /M(?:12|13|14).*share/i.test(d)
      ) return true;
    }

    const isShareText = labels.some(txt =>
      /^(?:[\d.,]+\s*[kmb]?\s+shares?|shares?\s*[:(]?\s*[\d.,]+\s*[kmb]?\)?)$/i.test(txt) ||
      /^(?:share|shares|แชร์|ส่งต่อ|compartir|compartilhar|partager|teilen|condividi|delen|поделиться|поділитися|udostępnij|paylaş|مشاركة|शेयर|bagikan|kongsi|chia sẻ|シェア|공유|分享|dela|del|jaa|sdílet|distribuie|megosztás|κοινοποίηση|ibahagi)$/i.test(txt) ||
      txt.startsWith("share ") ||
      txt.startsWith("share to") ||
      txt.startsWith("send this to friends") ||
      txt.startsWith("แชร์ไปยัง") ||
      txt.startsWith("ส่งสิ่งนี้ให้เพื่อน") ||
      txt.startsWith("แชร์โพสต์") ||
      txt.startsWith("compartir en") ||
      txt.startsWith("partager sur") ||
      txt.startsWith("in feed teilen"));

    return isShareText;
  }

  function visibleRect(el) {
    if (!(el instanceof HTMLElement)) return null;
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return (
      s.display !== "none" &&
      s.visibility !== "hidden" &&
      Number(s.opacity || 1) > 0
    ) ? r : null;
  }

  function getClickableCandidates(root=document) {
    return [...root.querySelectorAll(
      '[role="button"], button, a, div[tabindex="0"], span[tabindex="0"]'
    )].filter(el => {
      if (!(el instanceof HTMLElement)) return false;
      if (isExcludedSurface(el)) return false;
      if (el.closest('[role="dialog"], [role="menu"]')) return false;
      return explicitShareControl(el) || !!el.querySelector("svg, i, img");
    });
  }

  function clusterRows(controls) {
    const rows = [];
    for (const el of controls) {
      const r = el.getBoundingClientRect();
      const cy = r.top + r.height / 2;
      let row = rows.find(x => Math.abs(x.cy - cy) <= 12);
      if (!row) {
        row = { cy, items: [] };
        rows.push(row);
      }
      row.items.push({el, r});
      row.cy = row.items.reduce((a,b)=>a+(b.r.top+b.r.height/2),0)/row.items.length;
    }
    return rows;
  }

  function findActionBarForPost(postRoot) {
    if (isExcludedSurface(postRoot)) return null;
    const controls = getClickableCandidates(postRoot);
    const explicit = controls.find(explicitShareControl);
    if (explicit) {
      const anchorRect = explicit.getBoundingClientRect();
      const sameRow = controls
        .filter(el => {
          const r = el.getBoundingClientRect();
          return Math.abs((r.top+r.height/2) - (anchorRect.top+anchorRect.height/2)) <= 12;
        })
        .sort((a,b)=>a.getBoundingClientRect().left-b.getBoundingClientRect().left);
      return { anchor: explicit, rowItems: sameRow.length ? sameRow : [explicit] };
    }
    return null;
  }


  function findPostRootFromShareMarker(marker) {
    return findPostRoot(marker);
  }

  function makeInlineButton(postRoot, shareMarker=null) {
    const btn = document.createElement("div");
    btn.className = "fbvr-inline-button";
    btn.setAttribute("role","button");
    btn.setAttribute("tabindex","0");
    btn.setAttribute("aria-label", t("title"));
    btn.title = t("title");
    btn.innerHTML = `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm8-1a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM1.8 20c0-4 2.7-6.7 6.2-6.7s6.2 2.7 6.2 6.7v.5H1.8V20Zm12.8.5c.1-.4.1-.8.1-1.2 0-1.9-.6-3.6-1.7-4.9 1-.8 2.2-1.2 3.6-1.2 3.3 0 5.6 2.4 5.6 5.6v1.7h-7.6Z"/>
      </svg>`;
    const open = e => {
      e.preventDefault();
      e.stopPropagation();

      if (
        isMessengerRoute() ||
        isMessengerSurface(shareMarker || postRoot)
      ) {
        return;
      }

      const effectiveMarker =
        (shareMarker?.getAttribute?.("data-ad-rendering-role") === "share_button" ? shareMarker : null) ||
        shareMarker?.querySelector?.('[data-ad-rendering-role="share_button"]') ||
        shareMarker?.parentElement?.querySelector?.('[data-ad-rendering-role="share_button"]') ||
        postRoot?.querySelector?.('[data-ad-rendering-role="share_button"]') ||
        shareMarker;

      const resolvedRoot = effectiveMarker
        ? (findPostRootFromShareMarker(effectiveMarker) || postRoot)
        : postRoot;

      openModal(resolvedRoot, effectiveMarker);
    };
    btn.addEventListener("click",open,true);
    btn.addEventListener("keydown",e => { if (e.key==="Enter" || e.key===" ") open(e); });
    return btn;
  }

  const injectedShareActions = new WeakMap();

  function inlineShareSlot(anchor) {
    let item = anchor;
    for (let depth = 0; item?.parentElement && depth < 8; depth++) {
      const row = item.parentElement;
      if (row.matches?.('body, html, [role="main"], [role="feed"], [role="article"]')) break;
      const style = getComputedStyle(row);
      if ((style.display === "flex" || style.display === "inline-flex") &&
          (style.flexDirection || "row").startsWith("row")) {
        return { row, actionItem: item };
      }
      item = row;
    }
    return null;
  }

  function existingPostAction(postRoot) {
    const actions = [...postRoot.querySelectorAll(".fbvr-inline-button, .fbvr-action-clone, .fbvr-action-clean")]
      .filter(action => findPostRoot(action) === postRoot);
    // Repair duplicates left by a previous scan while preserving nested posts.
    for (const duplicate of actions.slice(1)) duplicate.remove();
    return actions[0] || null;
  }

  function injectNearAnchor(postRoot, anchor) {
    if (!anchor?.parentElement) return false;
    if (
      isMessengerSurface(anchor) ||
      isMessengerSurface(anchor.parentElement) ||
      isMessengerSurface(postRoot)
    ) return false;
    if (existingPostAction(postRoot)) return true;

    const btn = makeInlineButton(postRoot, anchor);

    // Clone only layout-critical sizing from neighboring icon so our button
    // fits the current compact Facebook row.
    const ar = anchor.getBoundingClientRect();
    if (ar.width >= 20 && ar.width <= 80) {
      btn.style.width = `${Math.round(ar.width)}px`;
      btn.style.minWidth = `${Math.round(ar.width)}px`;
    }
    if (ar.height >= 20 && ar.height <= 60) {
      btn.style.height = `${Math.round(ar.height)}px`;
    }

    (inlineShareSlot(anchor)?.actionItem || anchor).insertAdjacentElement("afterend", btn);
    postRoot.dataset.fbvrInjected = "1";
    return true;
  }

  function injectForPost(postRoot) {
    if (!postRoot?.querySelectorAll || isMessengerSurface(postRoot)) return;
    // A scan root may be a timeline. Handle each native Share control's card.
    for (const anchor of getClickableCandidates(postRoot).filter(explicitShareControl)) {
      const card = findPostRoot(anchor);
      if (card) injectNearAnchor(card, anchor);
    }
  }

  function isFacebookVideoPostSurface(postRoot) {
    if (!(postRoot instanceof HTMLElement)) return false;

    const path = String(location.pathname || "").toLowerCase();

    if (
      /^\/watch(?:\/|$)/.test(path) ||
      /^\/videos(?:\/|$)/.test(path) ||
      /^\/video(?:\/|$)/.test(path)
    ) {
      return true;
    }

    // Normal feed posts can also be video posts without a /watch route.
    return !!postRoot.querySelector("video");
  }

  function visibleSameRowActionControls(postRoot, shareAction) {
    if (
      !(postRoot instanceof HTMLElement) ||
      !(shareAction instanceof HTMLElement)
    ) {
      return [];
    }

    const sr = shareAction.getBoundingClientRect();
    const sy = sr.top + sr.height / 2;

    return [
      ...postRoot.querySelectorAll(
        '[role="button"], button, a[role="button"], div[tabindex="0"]'
      )
    ].filter(el => {
      if (!(el instanceof HTMLElement)) return false;
      if (el === shareAction || shareAction.contains(el) || el.contains(shareAction)) {
        // Keep the actual Share action itself, but skip nested wrappers that
        // would cause the same control to be counted multiple times.
        return el === shareAction;
      }
      if (isMessengerSurface(el)) return false;

      const r = visibleRect(el);
      if (!r) return false;

      if (
        r.width < 18 ||
        r.width > 260 ||
        r.height < 18 ||
        r.height > 72
      ) {
        return false;
      }

      const cy = r.top + r.height / 2;
      return Math.abs(cy - sy) <= 14;
    }).concat([shareAction]);
  }

  function directChildContaining(ancestor, descendant) {
    if (
      !(ancestor instanceof HTMLElement) ||
      !(descendant instanceof HTMLElement) ||
      !ancestor.contains(descendant)
    ) {
      return null;
    }

    let cur = descendant;
    while (
      cur.parentElement &&
      cur.parentElement !== ancestor
    ) {
      cur = cur.parentElement;
    }

    return cur.parentElement === ancestor ? cur : null;
  }

  function findVideoActionGroupSlot(postRoot, shareAction) {
    if (
      !isFacebookVideoPostSurface(postRoot) ||
      !(shareAction instanceof HTMLElement)
    ) {
      return null;
    }

    const sameRowControls =
      visibleSameRowActionControls(postRoot, shareAction);

    if (sameRowControls.length < 3) return null;

    const shareRect = shareAction.getBoundingClientRect();
    const shareCenterY = shareRect.top + shareRect.height / 2;

    // Walk upward from Share and find the SMALLEST horizontal container whose
    // direct child branches contain at least three same-row action controls.
    //
    // Video posts often have:
    //
    //   whole footer row
    //     ├─ LEFT action group  (Like / Comment / Share)
    //     └─ RIGHT stats group  (reactions / comments / views)
    //
    // The previous generic algorithm could stop at the whole footer row and
    // insert FBVR between those two groups. That is why the button appeared
    // far away from Share in video posts.
    let cur = shareAction.parentElement;

    for (let depth = 0; cur && depth < 10; depth++, cur = cur.parentElement) {
      if (!(cur instanceof HTMLElement)) continue;
      if (!postRoot.contains(cur)) break;

      const style = getComputedStyle(cur);
      const horizontal =
        style.display === "flex" ||
        style.display === "inline-flex" ||
        style.display === "grid";

      if (!horizontal) continue;

      const shareBranch =
        directChildContaining(cur, shareAction);

      if (!shareBranch) continue;

      const branches = new Map();

      for (const control of sameRowControls) {
        if (!cur.contains(control)) continue;

        const r = control.getBoundingClientRect();
        const cy = r.top + r.height / 2;
        if (Math.abs(cy - shareCenterY) > 14) continue;

        const branch =
          directChildContaining(cur, control);

        if (!branch) continue;

        const current = branches.get(branch) || [];
        current.push(control);
        branches.set(branch, current);
      }

      // We want the actual Like / Comment / Share group, where individual
      // action controls occupy separate sibling branches.
      if (branches.size >= 3 && branches.size <= 7) {
        const childRects = [...branches.keys()]
          .map(el => el.getBoundingClientRect())
          .filter(r => r.width > 8 && r.height > 8);

        if (childRects.length < 3) continue;

        const centers = childRects.map(r => r.top + r.height / 2);
        const spreadY = Math.max(...centers) - Math.min(...centers);

        if (spreadY <= 18) {
          return {
            row: cur,
            actionItem: shareBranch
          };
        }
      }
    }

    return null;
  }


  function injectExactFacebookShareButtons(root=document) {
    const markers = root.querySelectorAll?.('[data-ad-rendering-role="share_button"]') || [];

    for (const marker of markers) {
      if (!(marker instanceof HTMLElement)) continue;

      // Reels have a dedicated vertical action-rail integration. Never run the
      // normal horizontal feed-post injector on the same Share control.
      if (
        isReelRoute() &&
        findReelSurface(marker)
      ) {
        continue;
      }

      // Facebook Messenger also uses share_button markers for message/media
      // actions. They are not post reshare controls and must never receive
      // the People-who-shared button.
      if (isMessengerSurface(marker)) {
        delete marker.dataset.fbvrHandled;
        continue;
      }

      // Facebook can move the native marker to a new row while leaving our
      // old button mounted in a hidden/recycled row. Connectivity alone does
      // not mean the current share control still has its button.
      const tracked = injectedShareActions.get(marker);
      if (tracked?.isConnected) {
        const besideMarker = tracked.parentElement?.contains(marker);
        const markerRect = marker.parentElement?.getBoundingClientRect();
        const actionRect = tracked.getBoundingClientRect();
        const markerVisible = markerRect?.width > 0 && markerRect?.height > 0;
        const actionVisible = actionRect.width > 0 && actionRect.height > 0;
        if (besideMarker && (!markerVisible || actionVisible)) continue;
        tracked.remove();
        injectedShareActions.delete(marker);
      }

      // Facebook can replace the action row without removing this marker.
      // The local duplicate checks below verify that our button still exists.

      // Structure supplied from the user's current Facebook build:
      // outer wrapper
      //   └─ inner wrapper
      //       ├─ <i ... share sprite icon>
      //       └─ <div data-ad-rendering-role="share_button"></div>
      //
      // The visible clickable control is normally the inner wrapper or its parent.
      const inner = marker.parentElement;
      const outer = inner?.parentElement;
      if (!inner || !outer) continue;

      // A shared-post preview inside a docked Messenger reply can contain the
      // SAME data-ad-rendering-role="share_button" marker as a real Feed post.
      // Reject the entire chat surface before attempting post-root detection.
      if (
        isMessengerSurface(inner) ||
        isMessengerSurface(outer)
      ) {
        delete marker.dataset.fbvrHandled;
        continue;
      }

      // Find the post/container for this exact control.
      const postRoot = findPostRoot(marker);

      if (!postRoot) {
        // The native marker is enough to show the action. Some compact cards
        // expose neither a semantic header nor a permalink during rendering.
        // Keep the exact marker so makeInlineButton retries card resolution
        // on click; never substitute a neighboring post for an unknown card.
        if (isExcludedSurface(marker) || marker.closest('[role="menu"]')) continue;
        const anchor = marker.closest('[role="button"]') || outer;
        if (!anchor.parentElement) continue;
        const pending = makeInlineButton(outer, marker);
        pending.classList.add("fbvr-exact-share-neighbor");
        (inlineShareSlot(anchor)?.actionItem || anchor).insertAdjacentElement("afterend", pending);
        injectedShareActions.set(marker, pending);
        continue;
      }
      if (isMessengerSurface(postRoot)) continue;

      const existing = existingPostAction(postRoot);
      if (existing) {
        injectedShareActions.set(marker, existing);
        continue;
      }

      // Resolve Facebook's real Share action before duplicate checking.
      const shareAction =
        marker.closest('[role="button"]') ||
        outer.closest('[role="button"]');

      // Avoid duplicate actions for the same post/share control.
      if (
        inner.querySelector(':scope > .fbvr-inline-button') ||
        outer.querySelector(':scope > .fbvr-inline-button') ||
        shareAction?.parentElement?.querySelector(':scope > .fbvr-action-clean')
      ) {
        marker.dataset.fbvrHandled = "1";
        continue;
      }

      const btn = makeInlineButton(postRoot, marker);
      btn.classList.add("fbvr-exact-share-neighbor");

      // Match the compact Facebook icon dimensions.
      btn.style.width = "36px";
      btn.style.minWidth = "36px";
      btn.style.height = "36px";
      btn.style.marginLeft = "2px";

      // Do NOT clone Facebook's class list. The inspected v1.2.3 clone had
      // width 44px but computed height 0 because one of Facebook's internal
      // utility classes overrode our dimensions. Build a clean sibling instead.
      if (shareAction?.parentElement) {

        // Use Facebook's own current theme variables when available.
        const rootStyle = getComputedStyle(document.documentElement);
        const fbSecondary =
          rootStyle.getPropertyValue("--secondary-text").trim() ||
          rootStyle.getPropertyValue("--primary-icon").trim();

        const postBg =
          getComputedStyle(postRoot).backgroundColor ||
          getComputedStyle(document.body).backgroundColor ||
          "rgb(255,255,255)";
        const rgb = (postBg.match(/\d+/g) || ["255","255","255"]).slice(0,3).map(Number);
        const lum = rgb.length === 3 ? rgb[0]*0.299 + rgb[1]*0.587 + rgb[2]*0.114 : 255;
        const dark = lum < 115;

        const iconColor =
          "var(--secondary-text, var(--primary-icon, " +
          (dark ? "#B0B3B8" : "#65676B") +
          "))";

        const hoverBg =
          "var(--hover-overlay, var(--hover-background, " +
          (dark ? "rgba(255,255,255,.10)" : "#F0F2F5") +
          "))";

        const action = document.createElement("div");
        action.className = "fbvr-action-clean";
        action.setAttribute("role", "button");
        action.setAttribute("tabindex", "0");
        action.setAttribute("aria-label", t("title"));
        action.setAttribute("title", t("title"));

        action.innerHTML = `
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm8-1a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM1.8 20c0-4 2.7-6.7 6.2-6.7s6.2 2.7 6.2 6.7v.5H1.8V20Zm12.8.5c.1-.4.1-.8.1-1.2 0-1.9-.6-3.6-1.7-4.9 1-.8 2.2-1.2 3.6-1.2 3.3 0 5.6 2.4 5.6 5.6v1.7h-7.6Z"/>
          </svg>`;

        // Video posts use a split footer:
        //   LEFT  = Like / Comment / Share
        //   RIGHT = reaction/comment/view totals
        //
        // First resolve the dedicated left action group so FBVR stays directly
        // beside Share. For ordinary feed posts, keep the proven v1.2.6-style
        // generic placement as a fallback.
        const videoSlot =
          findVideoActionGroupSlot(postRoot, shareAction);

        const inlineSlot = videoSlot || inlineShareSlot(shareAction);
        let actionItem =
          inlineSlot?.actionItem ||
          shareAction;

        let row =
          inlineSlot?.row ||
          shareAction.parentElement;

        if (!inlineSlot) {
          let candidateItem = shareAction;
          let candidateRow = shareAction.parentElement;

          for (let depth = 0; candidateRow && depth < 3; depth++) {
            if (candidateRow === postRoot || candidateRow.matches?.('[role="article"], div[data-pagelet*="FeedUnit"], .x1a2a7pz')) {
              break;
            }
            const cs = getComputedStyle(candidateRow);
            const isRow = (cs.display === "flex" || cs.display === "inline-flex" || cs.display === "grid") && (cs.flexDirection || "row").startsWith("row");
            const btnCount = candidateRow.querySelectorAll?.('[role="button"], button, [data-ad-rendering-role="share_button"]').length;

            if (isRow && btnCount >= 2) {
              actionItem = candidateItem;
              row = candidateRow;
              break;
            }

            candidateItem = candidateRow;
            candidateRow = candidateRow.parentElement;
          }
        }

        const itemRect = actionItem.getBoundingClientRect();
        const height = Math.max(28, Math.round(itemRect.height || 36));

        // Compact icon-only action, matching Facebook's current small action row.
        action.style.setProperty("display", "inline-flex", "important");
        action.style.setProperty("align-items", "center", "important");
        action.style.setProperty("justify-content", "center", "important");
        action.style.setProperty("align-self", "center", "important");
        action.style.setProperty("flex", "0 0 36px", "important");
        action.style.setProperty("width", "36px", "important");
        action.style.setProperty("min-width", "36px", "important");
        action.style.setProperty("max-width", "36px", "important");
        action.style.setProperty("height", `${height}px`, "important");
        action.style.setProperty("min-height", `${height}px`, "important");
        action.style.setProperty("margin", "0", "important");
        action.style.setProperty("padding", "0", "important");
        action.style.setProperty("border", "0", "important");
        action.style.setProperty("border-radius", "6px", "important");
        action.style.setProperty("background", "transparent", "important");
        action.style.setProperty("color", iconColor, "important");
        action.style.setProperty("cursor", "pointer", "important");
        action.style.setProperty("position", "relative", "important");
        action.style.setProperty("overflow", "visible", "important");

        action.dataset.fbvrHover = hoverBg;

        const open = (e) => {
          e.preventDefault();
          e.stopPropagation();

          if (isMessengerRoute() || isMessengerSurface(marker)) {
            return;
          }

          const resolvedRoot = findPostRootFromShareMarker(marker) || postRoot;
          openModal(resolvedRoot, marker);
        };

        action.addEventListener("click", open, true);
        action.addEventListener("keydown", e => {
          if (e.key === "Enter" || e.key === " ") open(e);
        });

        action.addEventListener("mouseenter", () => {
          action.style.setProperty("background", action.dataset.fbvrHover || hoverBg, "important");
        });
        action.addEventListener("mouseleave", () => {
          action.style.setProperty("background", "transparent", "important");
        });

        // Insert at the row's child level, immediately after the wrapper that
        // contains Facebook's Share control.
        if (videoSlot) {
          action.classList.add("fbvr-video-action");
        }

        if (row && actionItem?.parentElement === row) {
          actionItem.insertAdjacentElement("afterend", action);
        } else {
          shareAction.insertAdjacentElement("afterend", action);
        }

        injectedShareActions.set(marker, action);
        // Remove temporary fallback.
        btn.remove();
      } else {
        (inlineShareSlot(outer)?.actionItem || outer).insertAdjacentElement("afterend", btn);
        injectedShareActions.set(marker, btn);
      }

      marker.dataset.fbvrHandled = "1";
      postRoot.dataset.fbvrInjected = "1";
    }
  }


  function clearInjectionStateForSpaNavigation() {
    document.querySelectorAll(
      ".fbvr-inline-button, " +
      ".fbvr-action-clone, " +
      ".fbvr-action-clean, " +
      ".fbvr-reel-action"
    ).forEach(el => el.remove());

    document.querySelectorAll(
      "[data-fbvr-handled], " +
      "[data-fbvr-reel-handled], " +
      "[data-fbvr-injected]"
    ).forEach(el => {
      delete el.dataset.fbvrHandled;
      delete el.dataset.fbvrReelHandled;
      delete el.dataset.fbvrInjected;
    });

    document.querySelectorAll(
      "[data-fbvr-resolve-key], [data-fbvr-resolve-root-key]"
    ).forEach(el => {
      el.removeAttribute("data-fbvr-resolve-key");
      el.removeAttribute("data-fbvr-resolve-root-key");
    });
  }

  function urlIsReel(urlValue) {
    try {
      const u = new URL(String(urlValue || ""), location.origin);
      return /^\/reel(?:\/|$)/i.test(u.pathname);
    } catch (_) {
      return false;
    }
  }

  function detectSpaRouteChange() {
    const currentURL = location.href;
    if (currentURL === fbvrLastURL) return false;

    const previousURL = fbvrLastURL;
    fbvrLastURL = currentURL;
    fbvrNavigationGeneration++;

    const previousWasReel = urlIsReel(previousURL);
    const nowIsReel = isReelRoute();

    // If this script survived the URL change into a Reel viewer, Facebook used
    // SPA navigation. A hard/direct page load never sets this flag.
    fbvrReelEnteredViaSpa = nowIsReel;

    DEBUG && console.debug("[FBVR] Facebook SPA route changed", {
      previousURL,
      currentURL,
      previousWasReel,
      nowIsReel,
      generation: fbvrNavigationGeneration
    });

    clearInjectionStateForSpaNavigation();

    // The full-screen Reel viewer is built in multiple asynchronous passes.
    const generation = fbvrNavigationGeneration;
    for (const delay of [120, 450, 1000, 1800]) {
      setTimeout(() => {
        if (generation !== fbvrNavigationGeneration) return;
        scan(document);
      }, delay);
    }

    return true;
  }

  function scan(root=document) {
    if (document.hidden) return;
    detectSpaRouteChange();

    // Facebook is an SPA, so an already-injected feed button can otherwise
    // survive a navigation into /messages. Remove it immediately.
    removeMessengerButtons(root);

    if (isMessengerRoute()) {
      return;
    }

    // Reels use a vertical right-side action rail. Insert the sharers control
    // directly under Facebook's native Share action instead of trying to use
    // the normal horizontal Like/Comment/Share post row.
    injectReelSharersButtons(root);

    if (isReelRoute()) {
      // If a Feed card remains mounted behind the Reel viewer, remove only
      // normal Feed FBVR actions. The right-side Reel action is kept.
      root.querySelectorAll?.(
        ".fbvr-inline-button, .fbvr-action-clone, .fbvr-action-clean"
      ).forEach(el => el.remove());

      return;
    }

    injectExactFacebookShareButtons(root);

    // Compact feed cards may have neither an article role nor a FeedUnit
    // pagelet. Start at native controls and resolve each owning card instead.
    injectForPost(root);
  }

  function relativeTimeIntlLocale() {
    // normalizedUILocale() follows Facebook's UI language first.
    // Convert our internal locale keys to standard BCP-47 tags where useful.
    const locale = normalizedUILocale();

    if (locale === "zh-cn") return "zh-CN";
    if (locale === "zh-tw") return "zh-TW";

    return locale || "en";
  }

  function formatRelativeTime(ms) {
    if (!ms) return "";

    const seconds =
      Math.max(
        1,
        Math.floor((Date.now() - ms) / 1000)
      );

    let value;
    let unit;

    if (seconds < 60) {
      value = seconds;
      unit = "second";
    } else {
      const minutes =
        Math.floor(seconds / 60);

      if (minutes < 60) {
        value = minutes;
        unit = "minute";
      } else {
        const hours =
          Math.floor(minutes / 60);

        if (hours < 24) {
          value = hours;
          unit = "hour";
        } else {
          const days =
            Math.floor(hours / 24);

          if (days < 7) {
            value = days;
            unit = "day";
          } else {
            value = Math.floor(days / 7);
            unit = "week";
          }
        }
      }
    }

    try {
      // Intl.NumberFormat with style:"unit" gives us native pluralization and
      // unit wording for every one of FBVR's supported UI languages while
      // preserving Facebook-style elapsed-time semantics without adding
      // "ago"/"ที่ผ่านมา".
      //
      // Examples:
      //   en: 2 hours
      //   th: 2 ชั่วโมง
      //   es: 2 horas
      //   ja: 2 時間
      //   ko: 2시간
      return new Intl.NumberFormat(
        relativeTimeIntlLocale(),
        {
          style: "unit",
          unit,
          unitDisplay: "long",
          maximumFractionDigits: 0
        }
      ).format(value);
    } catch (_) {
      // Very old browser/runtime fallback.
      const suffix = {
        second: "s",
        minute: "m",
        hour: "h",
        day: "d",
        week: "w"
      }[unit] || "";

      return `${value}${suffix}`;
    }
  }

  function escapeUI(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function makeModalShell() {
    const host = document.createElement("div");
    const shadow = host.attachShadow({ mode: "open" });

    const rootStyle = getComputedStyle(document.documentElement);
    const bodyStyle = getComputedStyle(document.body);

    function fbVar(name, fallback) {
      return rootStyle.getPropertyValue(name).trim() || fallback;
    }

    const pageBg = bodyStyle.backgroundColor || "rgb(255,255,255)";
    const nums = (pageBg.match(/\d+/g) || ["255","255","255"]).slice(0,3).map(Number);
    const luminance =
      nums.length === 3
        ? nums[0] * 0.299 + nums[1] * 0.587 + nums[2] * 0.114
        : 255;
    const dark = luminance < 115;

    const theme = {
      bg: fbVar("--web-wash", dark ? "#18191A" : "#F0F2F5"),
      surface: fbVar("--card-background", dark ? "#242526" : "#FFFFFF"),
      text: fbVar("--primary-text", dark ? "#E4E6EB" : "#050505"),
      secondary: fbVar("--secondary-text", dark ? "#B0B3B8" : "#65676B"),
      border: fbVar("--divider", dark ? "#3E4042" : "#CED0D4"),
      hover: fbVar("--hover-overlay", dark ? "#3A3B3C" : "#F0F2F5"),
      elevated: fbVar("--secondary-button-background", dark ? "#3A3B3C" : "#E4E6EB"),
      blue: fbVar("--accent", "#0866FF"),
      backdrop: dark ? "rgba(0,0,0,.68)" : "rgba(244,244,244,.80)"
    };

    shadow.innerHTML = `
      <style>
        :host {
          --fbvr-bg: ${theme.bg};
          --fbvr-surface: ${theme.surface};
          --fbvr-text: ${theme.text};
          --fbvr-secondary: ${theme.secondary};
          --fbvr-border: ${theme.border};
          --fbvr-hover: ${theme.hover};
          --fbvr-elevated: ${theme.elevated};
          --fbvr-blue: ${theme.blue};
          --fbvr-backdrop: ${theme.backdrop};
        }

        * { box-sizing: border-box; }

        .backdrop {
          position: fixed;
          inset: 0;
          z-index: 2147483646;
          background: var(--fbvr-backdrop);
          display: flex;
          align-items: center;
          justify-content: center;
          font-family: Arial, Helvetica, sans-serif;
          color: var(--fbvr-text);
          overscroll-behavior: contain;
        }

        .modal {
          width: min(560px, calc(100vw - 20px));
          height: min(860px, calc(100vh - 20px));
          background: var(--fbvr-surface);
          border-radius: 12px;
          box-shadow: 0 12px 28px rgba(0,0,0,.28), 0 2px 4px rgba(0,0,0,.18);
          overflow: hidden;
          display: flex;
          flex-direction: column;
        }

        .tooltipLayer {
          position: fixed;
          inset: 0;
          z-index: 2147483647;
          pointer-events: none;
        }

        .tooltipLayer .postReactionTooltip,
        .tooltipLayer .commentReactionPopup {
          display: block;
          position: fixed;
          left: 0;
          top: 0;
          right: auto;
          bottom: auto;
          transform: none;
          visibility: hidden;
          pointer-events: none;
        }

        .header {
          height: 60px;
          min-height: 60px;
          display: grid;
          grid-template-columns: 44px 1fr 44px;
          align-items: center;
          padding: 0 10px;
          background: var(--fbvr-surface);
          border-bottom: 1px solid var(--fbvr-border);
          flex: 0 0 auto;
        }

        .title {
          text-align: center;
          font-size: 20px;
          font-weight: 700;
          color: var(--fbvr-text);
        }

        .refresh,
        .close {
          width: 40px;
          height: 40px;
          border: 0;
          border-radius: 50%;
          cursor: pointer;
          color: var(--fbvr-text);
          background: var(--fbvr-elevated);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 0;
        }

        .refresh {
          justify-self: start;
        }

        .close {
          justify-self: end;
          font-size: 30px;
          line-height: 38px;
        }

        .refresh:hover,
        .close:hover {
          background: var(--fbvr-hover);
        }

        .refresh svg {
          width: 22px;
          height: 22px;
          fill: currentColor;
          pointer-events: none;
        }

        .refresh:active svg {
          transform: rotate(25deg);
        }

        .refresh.refreshing {
          cursor: default;
          opacity: .72;
        }

        .refresh.refreshing svg {
          animation: fbvrRefreshSpin .72s linear infinite;
        }

        @keyframes fbvrRefreshSpin {
          to { transform: rotate(360deg); }
        }

        .body {
          flex: 1 1 auto;
          min-height: 0;
          overflow-y: auto;
          overflow-x: hidden;
          overscroll-behavior: contain;
          background: var(--fbvr-bg);
          padding: 12px 10px 18px;
        }

        .status {
          padding: 28px 12px;
          text-align: center;
          color: var(--fbvr-secondary);
          font-size: 14px;
        }

        .modalFooter {
          flex: 0 0 auto;
          min-height: 42px;
          padding: 10px 16px 11px;
          border-top: 1px solid var(--fbvr-border);
          background: var(--fbvr-surface);
          color: var(--fbvr-secondary);
          display: flex;
          align-items: center;
          justify-content: center;
          text-align: center;
          font-size: 13px;
          line-height: 18px;
          font-weight: 600;
        }

        .post {
          background: var(--fbvr-surface);
          border: 1px solid var(--fbvr-border);
          border-radius: 10px;
          overflow: hidden;
          margin-bottom: 12px;
          box-shadow: 0 1px 2px rgba(0,0,0,.08);
        }

        .postHead {
          display: flex;
          align-items: center;
          padding: 12px 14px 6px;
        }

        .person {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
          color: inherit;
        }

        .profileLink,
        .postTimeLink,
        .commentAvatarLink,
        .commentNameLink,
        .nativeReplyProfileLink,
        .nativeReplyNameLink {
          color: inherit;
          text-decoration: none;
        }

        .profileLink,
        .commentAvatarLink,
        .nativeReplyProfileLink {
          flex: 0 0 auto;
          display: inline-flex;
        }

        .nameProfile:hover,
        .postTimeLink:hover,
        .commentNameLink:hover,
        .nativeReplyNameLink:hover {
          text-decoration: underline;
        }

        .avatar,
        .avatarFallback {
          width: 40px;
          height: 40px;
          flex: 0 0 40px;
          border-radius: 50%;
          background: var(--fbvr-elevated);
        }

        .avatar { object-fit: cover; }

        .avatarFallback {
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--fbvr-secondary);
          font-weight: 700;
        }

        .who {
          min-width: 0;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          justify-content: center;
        }

        .directedTitleLine {
          display: flex;
          align-items: baseline;
          min-width: 0;
          max-width: 100%;
          gap: 4px;
          line-height: 18px;
        }

        .name {
          display: block;
          color: var(--fbvr-text);
          font-size: 15px;
          font-weight: 600;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          max-width: 100%;
        }

        .directedTitleLine .name {
          flex: 0 1 auto;
        }

        .groupArrow {
          flex: 0 0 auto;
          color: var(--fbvr-secondary);
          font-size: 14px;
          line-height: 18px;
        }

        .groupDestination {
          min-width: 0;
          flex: 1 1 auto;
          color: var(--fbvr-text);
          text-decoration: none;
          font-size: 15px;
          font-weight: 600;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .groupDestination:hover {
          text-decoration: underline;
        }

        .time {
          margin-top: 2px;
          color: var(--fbvr-secondary);
          font-size: 13px;
          display: flex;
          align-items: center;
          gap: 5px;
          width: fit-content;
          line-height: 16px;
        }

        .privacy {
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }

        .privacyIcon {
          width: 15px;
          height: 15px;
          flex: 0 0 15px;
          color: currentColor;
        }

        .message {
          padding: 5px 14px 12px;
          white-space: pre-wrap;
          word-break: break-word;
          color: var(--fbvr-text);
          font-size: 15px;
          line-height: 20px;
        }

        .engagement {
          min-height: 38px;
          padding: 6px 14px 8px;
          display: none;
          align-items: center;
          justify-content: space-between;
          color: var(--fbvr-secondary);
          font-size: 14px;
        }

        .engagement.visible { display: flex; }

        .reactionSide,
        .countSide {
          display: flex;
          align-items: center;
        }

        .reactionSide {
          min-width: 0;
          gap: 6px;
        }

        .reactionStack {
          display: inline-flex;
          align-items: center;
          padding-left: 1px;
          min-height: 27px;
        }

        .reactionBadge {
          width: 25px;
          height: 25px;
          margin-left: -5px;
          border-radius: 50%;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border: 2px solid var(--fbvr-surface);
          font-size: 15px;
          line-height: 1;
          flex: 0 0 25px;
        }

        .reactionBadge:first-child { margin-left: 0; }

        .reactionBadge.like { background:#0866FF; }
        .reactionBadge.love {
          background:#F55368;
          color:#fff;
        }
        .reactionBadge.care { background:#F7B125; }
        .reactionBadge.haha { background:#F7B125; }
        .reactionBadge.wow  { background:#F7B125; }
        .reactionBadge.sad  { background:#F7B125; }
        .reactionBadge.angry{ background:#E9710F; }

        .reactionTotal {
          color: var(--fbvr-secondary);
          white-space: nowrap;
        }

        .reactionSide {
          position: relative;
        }

        .reactionBadge {
          position: relative;
          cursor: default;
        }

        .postReactionTooltip {
          display: none;
          position: absolute;
          left: 50%;
          bottom: calc(100% + 9px);
          transform: translateX(-50%);
          min-width: 150px;
          max-width: 280px;
          padding: 8px 10px;
          border-radius: 7px;
          background: rgba(35,35,35,.97);
          color: #fff;
          box-shadow: 0 3px 10px rgba(0,0,0,.32);
          z-index: 40;
          font-size: 12px;
          line-height: 1.35;
          pointer-events: none;
          text-align: left;
        }

        .reactionBadge:hover .postReactionTooltip {
          display: block;
        }

        .postReactionTooltipTitle {
          font-weight: 700;
          margin-bottom: 4px;
          white-space: nowrap;
        }

        .postReactionTooltipName {
          white-space: normal;
          overflow-wrap: anywhere;
        }

        .postReactionTooltipMore {
          opacity: .78;
          margin-top: 2px;
        }

        .countSide {
          gap: 14px;
          margin-left: 16px;
        }

        .countItem {
          display: inline-flex;
          gap: 5px;
          align-items: center;
          white-space: nowrap;
          color: var(--fbvr-secondary);
        }

        .countItem svg {
          width: 21px;
          height: 21px;
          fill: currentColor;
          flex: 0 0 21px;
        }

        .actions {
          margin: 0 12px;
          padding: 4px 0;
          border-top: 1px solid var(--fbvr-border);
          display: grid;
          grid-template-columns: repeat(3, 1fr);
        }

        .action {
          min-height: 36px;
          border: 0;
          border-radius: 6px;
          background: transparent;
          color: var(--fbvr-secondary);
          text-decoration: none;
          cursor: pointer;
          font-size: 14px;
          font-weight: 600;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
        }

        .action:hover { background: var(--fbvr-hover); }

        .action svg {
          width: 19px;
          height: 19px;
          fill: currentColor;
        }


        .commentSection {
          padding: 14px 14px 12px;
        }

        .commentHeader {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 10px;
          color: var(--fbvr-secondary);
          font-size: 14px;
          font-weight: 600;
          position: relative;
          z-index: 5;
        }

        .commentSortWrap {
          position: relative;
        }

        .commentSort {
          border: 0;
          background: transparent;
          color: inherit;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font: inherit;
          font-weight: 600;
          padding: 3px 2px;
          border-radius: 5px;
        }

        .commentSort:hover {
          background: var(--fbvr-hover);
        }

        .commentSortCaret {
          width: 0;
          height: 0;
          border-left: 5px solid transparent;
          border-right: 5px solid transparent;
          border-top: 6px solid var(--fbvr-secondary);
        }

        .commentSortMenu {
          position: absolute;
          left: 0;
          top: calc(100% + 5px);
          min-width: 180px;
          padding: 6px;
          border-radius: 8px;
          background: var(--fbvr-surface);
          border: 1px solid var(--fbvr-border);
          box-shadow: 0 8px 24px rgba(0,0,0,.24);
          z-index: 100;
          display: none;
        }

        .commentSortMenu.open {
          display: block;
        }

        .commentSortOption {
          width: 100%;
          border: 0;
          background: transparent;
          color: var(--fbvr-text);
          cursor: pointer;
          text-align: left;
          padding: 9px 10px;
          border-radius: 6px;
          font-size: 14px;
          font-weight: 500;
        }

        .commentSortOption:hover,
        .commentSortOption.selected {
          background: var(--fbvr-hover);
        }

        .commentSortOption.selected {
          font-weight: 700;
        }

        .commentList {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .commentRow {
          display: grid;
          grid-template-columns: 32px minmax(0, 1fr);
          gap: 8px;
          align-items: start;
        }

        .commentAvatarLink {
          width: 36px;
          height: 36px;
          border-radius: 50%;
        }

        .commentAvatar,
        .commentAvatarFallback {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          object-fit: cover;
          background: var(--fbvr-elevated);
        }

        .commentAvatarFallback {
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--fbvr-secondary);
          font-weight: 700;
          font-size: 12px;
        }

        .commentMain { min-width: 0; }

        .commentBubble {
          display: inline-block;
          max-width: 100%;
          background: var(--fbvr-elevated);
          border-radius: 18px;
          padding: 8px 12px;
          color: var(--fbvr-text);
        }

        .commentName {
          font-size: 13px;
          font-weight: 600;
          line-height: 16px;
          margin-bottom: 2px;
        }

        .commentText {
          font-size: 14px;
          line-height: 18px;
          white-space: pre-wrap;
          word-break: break-word;
        }

        .commentMeta {
          min-height: 18px;
          padding: 2px 8px 0;
          color: var(--fbvr-secondary);
          font-size: 12px;
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .commentReaction {
          margin-left: auto;
          display: inline-flex;
          align-items: center;
          gap: 3px;
          position: relative;
          cursor: default;
        }

        .commentReaction:hover .commentReactionPopup {
          display: block;
        }

        .commentReactionPopup {
          display: none;
          position: absolute;
          right: 0;
          bottom: calc(100% + 7px);
          min-width: 145px;
          max-width: 280px;
          padding: 7px 9px;
          border-radius: 7px;
          background: rgba(35,35,35,.97);
          color: #fff;
          box-shadow: 0 3px 10px rgba(0,0,0,.32);
          z-index: 30;
          font-size: 12px;
          pointer-events: none;
        }

        .commentReactionPopupRow {
          display: flex;
          align-items: flex-start;
          gap: 7px;
          padding: 2px 0;
        }

        .commentReactionPopupText {
          display: flex;
          flex-direction: column;
          min-width: 0;
        }

        .reactionTooltipLoading {
          opacity: .78;
          white-space: nowrap;
        }

        .reactionOwnerNames {
          display: block;
          margin-top: 1px;
          opacity: .82;
          font-size: 11px;
          white-space: normal;
          line-height: 1.25;
        }

        .commentReactionTotal {
          color: var(--fbvr-secondary);
        }

        .commentReactionStack {
          display: inline-flex;
          align-items: center;
          padding-left: 2px;
        }

        .commentReactionIcon {
          width: 21px;
          height: 21px;
          margin-left: -5px;
          border-radius: 50%;
          color: #fff;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 12px;
          line-height: 1;
          border: 1px solid var(--fbvr-surface);
          flex: 0 0 21px;
        }

        .commentReactionIcon:first-child { margin-left: 0; }
        .commentReactionIcon.like { background:#0866FF; }
        .commentReactionIcon.love {
          background:#F55368;
          color:#fff;
        }
        .commentReactionIcon.care,
        .commentReactionIcon.haha,
        .commentReactionIcon.wow,
        .commentReactionIcon.sad { background:#F7B125; }
        .commentReactionIcon.angry { background:#E9710F; }

        .replySummary {
          margin: 4px 0 0 8px;
          color: var(--fbvr-secondary);
          font-size: 13px;
          font-weight: 600;
        }



        .nativeReplySummary {
          margin: 6px 0 0 8px;
          display: flex;
          align-items: center;
          gap: 6px;
          color: var(--fbvr-secondary);
          font-size: 13px;
        }

        .nativeReplySummary.clickable { cursor: pointer; }
        .nativeReplySummary.clickable:hover .nativeReplyText { text-decoration: underline; }

        .nativeReplyProfileLink {
          width: 28px;
          height: 28px;
          border-radius: 50%;
        }

        .nativeReplyAvatar,
        .nativeReplyAvatarFallback {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          flex: 0 0 28px;
          object-fit: cover;
          background: var(--fbvr-elevated);
        }

        .nativeReplyAvatarFallback {
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 10px;
          font-weight: 700;
        }

        .nativeReplyText {
          font-weight: 600;
        }

        .nativeReplyTime {
          font-weight: 400;
          margin-left: 3px;
        }

        .replyToggle {
          margin: 4px 0 0 8px;
          border: 0;
          background: transparent;
          color: var(--fbvr-secondary);
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          padding: 2px 0;
          text-align: left;
        }

        .replyToggle:hover { text-decoration: underline; }

        .replyLine {
          display: inline-flex;
          align-items: center;
          gap: 5px;
        }

        .replyLine::before {
          content: "";
          width: 18px;
          height: 1px;
          background: var(--fbvr-border);
          display: inline-block;
        }

        .replyMore {
          margin: 6px 0 0 40px;
          border: 0;
          background: transparent;
          color: var(--fbvr-secondary);
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          padding: 0;
          text-align: left;
        }

        .replyMore:hover { text-decoration: underline; }

        .replyLoading {
          margin: 8px 0 0 40px;
          display: flex;
          align-items: center;
          gap: 8px;
          color: var(--fbvr-secondary);
          font-size: 13px;
        }

        .replyMiniSpinner {
          width: 18px;
          height: 18px;
          border: 2px solid var(--fbvr-border);
          border-top-color: var(--fbvr-blue);
          border-radius: 50%;
          animation: spin .8s linear infinite;
          flex: 0 0 18px;
        }

        .replyError {
          margin: 7px 0 0 40px;
          color: var(--fbvr-secondary);
          font-size: 13px;
        }

        .nestedReplies {
          margin-top: 8px;
          margin-left: 8px;
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .commentMore {
          border: 0;
          background: transparent;
          color: var(--fbvr-secondary);
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          padding: 8px 0 0 40px;
          text-align: left;
        }

        .commentMore:hover { text-decoration: underline; }

        .bottomLoader {
          min-height: 44px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--fbvr-secondary);
          font-size: 13px;
        }

        .spinner {
          width: 26px;
          height: 26px;
          border: 3px solid var(--fbvr-border);
          border-top-color: var(--fbvr-blue);
          border-radius: 50%;
          animation: spin .8s linear infinite;
        }

        @keyframes spin { to { transform: rotate(360deg); } }
      </style>

      <div class="backdrop">
        <div class="modal" role="dialog" aria-modal="true" aria-label="${escapeUI(t("title"))}">
          <div class="header">
            <button
              class="refresh"
              type="button"
              aria-label="${escapeUI(t("refresh"))}"
              title="${escapeUI(t("refresh"))}"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20.5 6.2V2.8a1 1 0 1 1 2 0v6.4a1 1 0 0 1-1 1h-6.4a1 1 0 1 1 0-2h3.7A8 8 0 1 0 20 14.1a1 1 0 0 1 2 .5A10 10 0 1 1 20.5 6.2Z"/>
              </svg>
            </button>
            <div class="title">${escapeUI(t("title"))}</div>
            <button class="close" aria-label="${escapeUI(t("close"))}">×</button>
          </div>
          <div class="body">
            <div class="status">
              <div class="spinner" style="margin:0 auto 12px"></div>
              ${escapeUI(t("loadingShares"))}
            </div>
          </div>
          <div class="modalFooter">${escapeUI(t("privacyNotice"))}</div>
        </div>
        <div class="tooltipLayer" aria-hidden="true"></div>
      </div>
    `;

    document.documentElement.appendChild(host);
    return { host, shadow };
  }

  async function openModal(postRoot, shareMarker = null) {
    // Open immediately; resolve/fetch after the modal has painted.
    const { host, shadow } = makeModalShell();
    const backdrop = shadow.querySelector(".backdrop");
    const body = shadow.querySelector(".body");
    const refreshBtn = shadow.querySelector(".refresh");
    const closeBtn = shadow.querySelector(".close");
    const tooltipLayer = shadow.querySelector(".tooltipLayer");

    let closed = false;
    let detected = null;
    let cursor = null;
    let hasNextPage = false;
    let loadingMore = false;
    let paginationError = null;
    let detailObserver = null;
    let refreshData = null;
    let dataGeneration = 0;
    let refreshInProgress = false;

    const known = new Set();
    const detailCache = new Map();
    const detailQueue = [];
    let detailActive = 0;
    const MAX_DETAIL_CONCURRENCY = 2;

    shadow.addEventListener("click", event => {
      if (event.target.closest(".commentSortWrap")) return;

      for (const menu of shadow.querySelectorAll(".commentSortMenu.open")) {
        menu.classList.remove("open");
      }
    });


    // ------------------------------------------------------
    // Lock Facebook behind the modal
    // ------------------------------------------------------
    const oldHtmlOverflow = document.documentElement.style.overflow;
    const oldBodyOverflow = document.body.style.overflow;

    // Firefox Reel fix:
    //
    // Facebook's full-screen Reel viewer uses a scroll/snap-style surface.
    // In Firefox, changing <html>/<body> overflow while that viewer is active
    // can force a scroll-snap/layout recalculation. The visible symptom is a
    // "slide to next Reel" animation even though Facebook ends up on the SAME
    // Reel.
    //
    // The modal already blocks wheel/touch/keyboard and covers the page with a
    // fixed backdrop, so on Reel routes we can safely leave Facebook's overflow
    // state untouched.
    const fbvrSkipOverflowLockForReel =
      isReelRoute();

    if (!fbvrSkipOverflowLockForReel) {
      document.documentElement.style.overflow = "hidden";
      document.body.style.overflow = "hidden";
    }

    const eventIsInsideBody = (event) =>
      event.composedPath().some(node => node === body);

    const blockWheel = (event) => {
      if (!eventIsInsideBody(event)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    const blockTouch = (event) => {
      if (!eventIsInsideBody(event)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    const scrollKeys = new Set([
      "PageUp", "PageDown", "Home", "End",
      "ArrowUp", "ArrowDown", " ", "Spacebar"
    ]);

    const blockKeyboardScroll = (event) => {
      if (!scrollKeys.has(event.key)) return;
      if (!event.composedPath().includes(host)) {
        event.preventDefault();
      }
    };

    document.addEventListener("wheel", blockWheel, { capture: true, passive: false });
    document.addEventListener("touchmove", blockTouch, { capture: true, passive: false });
    document.addEventListener("keydown", blockKeyboardScroll, true);

    // Clicking the dimmed area closes the modal without allowing the click to
    // reach Facebook behind it. Clicks inside .modal bubble with a different
    // target and therefore keep the modal open.
    backdrop.addEventListener("click", (event) => {
      if (event.target === backdrop) {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    });

    const onEscape = (event) => {
      if (event.key === "Escape" && !closed) {
        event.preventDefault();
        close();
      }
    };
    document.addEventListener("keydown", onEscape, true);

    function cleanup() {
      detailObserver?.disconnect();

      document.removeEventListener("wheel", blockWheel, true);
      document.removeEventListener("touchmove", blockTouch, true);
      document.removeEventListener("keydown", blockKeyboardScroll, true);
      document.removeEventListener("keydown", onEscape, true);

      if (!fbvrSkipOverflowLockForReel) {
        document.documentElement.style.overflow = oldHtmlOverflow;
        document.body.style.overflow = oldBodyOverflow;
      }
    }

    function close() {
      if (closed) return;
      closed = true;
      cleanup();
      host.remove();
    }

    closeBtn.addEventListener("click", close);

    // Refresh only the DATA inside this modal. The modal itself remains open,
    // preserving its position and avoiding the close/reopen flash.
    refreshBtn?.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();

      if (
        closed ||
        refreshInProgress ||
        typeof refreshData !== "function"
      ) {
        return;
      }

      refreshData();
    });

    await new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(resolve))
    );
    if (closed) return;

    // shareMarker?.setAttribute("data-fbvr-resolution", "started");
    try {
      detected = await detectFeedbackID(postRoot, shareMarker);
//       if (detected) shareMarker?.setAttribute("data-fbvr-resolution", "resolved");
//       else if (shareMarker?.getAttribute("data-fbvr-resolution") !== "missing-post-root") {
//         shareMarker?.setAttribute("data-fbvr-resolution", "no-usable-post-id");
//       }
    } catch (error) {
      // shareMarker?.setAttribute("data-fbvr-resolution", "exception");
      // shareMarker?.setAttribute("data-fbvr-resolution-error", error?.name || "Error");
      detected = null;
    }

    if (closed) return;

    if (!detected) {
      body.innerHTML = `
        <div class="status">
          <strong style="color:var(--fbvr-text)">${escapeUI(t("couldNotResolve"))}</strong><br><br>
          ${escapeUI(t("resolveDetails"))}
        </div>`;
      return;
    }

    const list = document.createElement("div");
    list.innerHTML = `
      <div class="status">
        <div class="spinner" style="margin:0 auto 12px"></div>
        ${escapeUI(t("loadingShares"))}
      </div>`;

    body.innerHTML = "";

    const postReactionTooltipCache = new Map();
    const commentReactionTooltipCache = new Map();

    const bottomLoader = document.createElement("div");
    bottomLoader.className = "bottomLoader";
    body.append(list, bottomLoader);

    function profileUrl(profile, userID) {
      if (profile) return profile;
      return userID
        ? `https://www.facebook.com/${userID}`
        : "";
    }

    function postUrl(row) {
      if (row.post_url) return row.post_url;

      if (row.profile && row.post_id) {
        return `${row.profile.replace(/\/$/, "")}/posts/${row.post_id}`;
      }

      return row.post_id
        ? `https://www.facebook.com/${row.post_id}`
        : (row.profile || "#");
    }

    function showFloatingTooltip(anchor, tooltip) {
      if (!tooltipLayer || !anchor || !tooltip) return;

      if (tooltip.parentNode !== tooltipLayer) {
        tooltipLayer.appendChild(tooltip);
      }

      tooltip.style.visibility = "hidden";
      tooltip.style.display = "block";
      tooltip.style.left = "0px";
      tooltip.style.top = "0px";

      const anchorRect = anchor.getBoundingClientRect();
      const tooltipRect = tooltip.getBoundingClientRect();

      const margin = 8;
      let left =
        anchorRect.left +
        (anchorRect.width / 2) -
        (tooltipRect.width / 2);

      left = Math.max(
        margin,
        Math.min(left, window.innerWidth - tooltipRect.width - margin)
      );

      let top = anchorRect.top - tooltipRect.height - margin;

      if (top < margin) {
        top = anchorRect.bottom + margin;
      }

      top = Math.max(
        margin,
        Math.min(top, window.innerHeight - tooltipRect.height - margin)
      );

      tooltip.style.left = `${Math.round(left)}px`;
      tooltip.style.top = `${Math.round(top)}px`;
      tooltip.style.visibility = "visible";
    }

    function hideFloatingTooltip(tooltip) {
      if (!tooltip) return;
      if (tooltip.parentNode === tooltipLayer) {
        tooltip.remove();
      }
    }

    function makeAction(label, iconPath, row, kind) {
      const a = document.createElement("a");
      a.className = "action";
      a.href = postUrl(row);
      a.target = "_blank";
      a.rel = "noreferrer";
      a.title = `Open this shared post to ${kind}`;
      a.innerHTML = `
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${iconPath}"/></svg>
        <span>${label}</span>`;
      return a;
    }

    function escapeHtml(value) {
      return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
    }

    function reactionVisual(name) {
      const raw = String(name || "");
      const n = raw.toLowerCase();

      const reactionIdMap = {
        "1635855486666999": { cls: "like", symbol: "👍" },
        "1678524932434102": { cls: "love", symbol: "❤" },
        "613557422527858": { cls: "care", symbol: "🥰" },
        "115940658764963": { cls: "haha", symbol: "😆" },
        "478547315650144": { cls: "wow", symbol: "😮" },
        "908563459236466": { cls: "sad", symbol: "😢" },
        "444813342392137": { cls: "angry", symbol: "😡" }
      };

      if (reactionIdMap[raw]) return reactionIdMap[raw];

      if (n.includes("love")) {
        return { cls: "love", symbol: "❤" };
      }
      if (n.includes("care")) {
        return { cls: "care", symbol: "🥰" };
      }
      if (n.includes("haha") || n.includes("laugh")) {
        return { cls: "haha", symbol: "😆" };
      }
      if (n.includes("wow")) {
        return { cls: "wow", symbol: "😮" };
      }
      if (n.includes("sad")) {
        return { cls: "sad", symbol: "😢" };
      }
      if (n.includes("angry")) {
        return { cls: "angry", symbol: "😡" };
      }

      return { cls: "like", symbol: "👍" };
    }


    function reactionIDFor(type) {
      const key = String(type || "").toLowerCase();

      if (key.includes("love")) return "1678524932434102";
      if (key.includes("care")) return "613557422527858";
      if (key.includes("haha") || key.includes("laugh")) return "115940658764963";
      if (key.includes("wow")) return "478547315650144";
      if (key.includes("sad")) return "908563459236466";
      if (key.includes("angry")) return "444813342392137";
      return "1635855486666999";
    }

    function privacyIconSVG(isPublic) {
      if (isPublic === true) {
        return `
          <svg class="privacyIcon" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.4"/>
            <path d="M1.9 8h12.2M8 1.8c1.7 1.7 2.6 3.8 2.6 6.2S9.7 12.5 8 14.2M8 1.8C6.3 3.5 5.4 5.6 5.4 8s.9 4.5 2.6 6.2"
              fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"/>
          </svg>`;
      }

      if (isPublic === false) {
        return `
          <svg class="privacyIcon" viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="6" cy="5.2" r="2.5" fill="currentColor"/>
            <path d="M1.8 12.9c.2-2.5 1.8-4.2 4.2-4.2s4 1.7 4.2 4.2c0 .5-.3.8-.8.8H2.6c-.5 0-.8-.3-.8-.8Z" fill="currentColor"/>
            <circle cx="11.4" cy="6.1" r="1.8" fill="currentColor" opacity=".75"/>
            <path d="M9.8 9.4c.6-.5 1.3-.7 2.1-.7 1.6 0 2.7 1.1 2.9 2.8.1.4-.2.7-.6.7h-2.9c-.2-1.1-.7-2-1.5-2.8Z" fill="currentColor" opacity=".75"/>
          </svg>`;
      }

      return "";
    }



    function mergeCommentItems(base, extra) {
      const byKey = new Map();

      function keyFor(comment) {
        return (
          comment?.id ||
          `${comment?.user_id || ""}:${comment?.created_time || 0}:${comment?.text || ""}`
        );
      }

      function mergeOne(oldItem, newItem) {
        if (!oldItem) return { ...newItem };
        if (!newItem) return { ...oldItem };

        const oldReplies = Array.isArray(oldItem.replies) ? oldItem.replies : [];
        const newReplies = Array.isArray(newItem.replies) ? newItem.replies : [];

        const replyMap = new Map();
        for (const reply of [...oldReplies, ...newReplies]) {
          const key =
            reply?.id ||
            `${reply?.user_id || ""}:${reply?.created_time || 0}:${reply?.text || ""}`;
          if (!key) continue;
          if (!replyMap.has(key)) replyMap.set(key, reply);
          else replyMap.set(key, { ...replyMap.get(key), ...reply });
        }

        const reactionTypes = [
          ...(oldItem.reactionTypes || []),
          ...(newItem.reactionTypes || [])
        ].filter((value, index, arr) => value && arr.indexOf(value) === index);

        const reactionBreakdownMap = new Map();
        for (const item of [
          ...(oldItem.reactionBreakdown || []),
          ...(newItem.reactionBreakdown || [])
        ]) {
          if (!item?.type) continue;
          const previous = reactionBreakdownMap.get(item.type);
          reactionBreakdownMap.set(item.type, {
            type: item.type,
            count:
              item.count !== null && item.count !== undefined
                ? item.count
                : previous?.count ?? null,
            names: [
              ...(previous?.names || []),
              ...(item.names || [])
            ].filter((value, index, arr) => value && arr.indexOf(value) === index)
          });
        }

        const reactionBreakdown = [...reactionBreakdownMap.values()];

        const replyQueryMap = new Map();
        for (const query of [
          ...(oldItem.replyQueries || []),
          ...(newItem.replyQueries || [])
        ]) {
          if (!query?.feedbackID || !query?.expansionToken) continue;
          const key = `${query.feedbackID}|${query.expansionToken}`;
          const previous = replyQueryMap.get(key);
          if (!previous || Number(query.score || 0) > Number(previous.score || 0)) {
            replyQueryMap.set(key, query);
          }
        }

        const replyQueries = [...replyQueryMap.values()]
          .sort((a, b) => Number(b.score || 0) - Number(a.score || 0));

        const bestReplyQuery = replyQueries[0] || null;

        return {
          ...oldItem,
          ...newItem,

          // Preserve useful text/profile fields if the richer duplicate omitted them.
          name: newItem.name || oldItem.name,
          profile: newItem.profile || oldItem.profile,
          avatar: newItem.avatar || oldItem.avatar,
          text: newItem.text || oldItem.text,
          created_time: newItem.created_time || oldItem.created_time,

          reactions:
            newItem.reactions !== null && newItem.reactions !== undefined
              ? newItem.reactions
              : oldItem.reactions,

          reactionTypes,
          reactionBreakdown,

          replyCount: Math.max(
            Number(oldItem.replyCount || 0),
            Number(newItem.replyCount || 0),
            replyMap.size
          ),

          replyPreview:
            newItem.replyPreview ||
            oldItem.replyPreview ||
            null,

          feedback_id:
            bestReplyQuery?.feedbackID ||
            newItem.feedback_id ||
            oldItem.feedback_id ||
            "",

          expansionToken:
            bestReplyQuery?.expansionToken ||
            newItem.expansionToken ||
            oldItem.expansionToken ||
            "",

          replyQueries,

          repliesPageInfo:
            newItem.repliesPageInfo ||
            oldItem.repliesPageInfo ||
            null,

          replies: [...replyMap.values()]
        };
      }

      for (const comment of [...(base || []), ...(extra || [])]) {
        if (!comment) continue;
        const key = keyFor(comment);
        if (!key) continue;
        byKey.set(key, mergeOne(byKey.get(key), comment));
      }

      // Map insertion order preserves Facebook's returned order, which is
      // what the native "Most relevant" view should use. "Newest" is applied
      // later as an explicit user-selected sort.
      return [...byKey.values()];
    }

    function makeCommentRow(comment, nested = false, sharedPostRow = null) {
      const rowEl = document.createElement("div");
      rowEl.className = "commentRow";

      const commentProfile =
        profileUrl(comment.profile, comment.user_id);

      let avatarVisual;
      if (comment.avatar) {
        avatarVisual = document.createElement("img");
        avatarVisual.className = "commentAvatar";
        avatarVisual.src = comment.avatar;
        avatarVisual.alt = "";
      } else {
        avatarVisual = document.createElement("div");
        avatarVisual.className = "commentAvatarFallback";
        avatarVisual.textContent = (comment.name || "?").trim()[0] || "?";
      }

      let avatar = avatarVisual;

      if (commentProfile) {
        const avatarLink = document.createElement("a");
        avatarLink.className = "commentAvatarLink";
        avatarLink.href = commentProfile;
        avatarLink.target = "_blank";
        avatarLink.rel = "noreferrer";
        avatarLink.title = t("openProfile", {
          name: comment.name || "user"
        });
        avatarLink.appendChild(avatarVisual);
        avatar = avatarLink;
      }

      const main = document.createElement("div");
      main.className = "commentMain";

      const bubble = document.createElement("div");
      bubble.className = "commentBubble";

      const name = document.createElement(commentProfile ? "a" : "div");
      name.className =
        commentProfile
          ? "commentName commentNameLink"
          : "commentName";
      name.textContent = comment.name || "(unknown)";

      if (commentProfile) {
        name.href = commentProfile;
        name.target = "_blank";
        name.rel = "noreferrer";
      }

      const text = document.createElement("div");
      text.className = "commentText";
      text.textContent = comment.text || "";

      bubble.append(name, text);

      const meta = document.createElement("div");
      meta.className = "commentMeta";

      const time = document.createElement("span");
      time.textContent = formatRelativeTime(comment.created_time);

      meta.appendChild(time);

      if (
        comment.reactions !== null &&
        comment.reactions !== undefined &&
        Number(comment.reactions) > 0
      ) {
        const reaction = document.createElement("span");
        reaction.className = "commentReaction";

        const total = document.createElement("span");
        total.className = "commentReactionTotal";
        total.textContent = String(comment.reactions);

        const stack = document.createElement("span");
        stack.className = "commentReactionStack";

        const breakdown =
          Array.isArray(comment.reactionBreakdown)
            ? comment.reactionBreakdown.filter(x => x?.type)
            : [];

        const types =
          breakdown.length
            ? breakdown.slice(0, 3).map(x => x.type)
            : (
                comment.reactionTypes?.length
                  ? comment.reactionTypes.slice(0, 3)
                  : ["Like"]
              );

        for (const type of types) {
          const visual = reactionVisual(type);
          const icon = document.createElement("span");
          icon.className = `commentReactionIcon ${visual.cls}`;
          icon.textContent = visual.symbol;

          const breakdownItem = breakdown.find(x => x.type === type);
          icon.title =
            breakdownItem?.count !== null &&
            breakdownItem?.count !== undefined
              ? `${type}: ${breakdownItem.count}`
              : type;

          stack.appendChild(icon);
        }

        reaction.append(total, stack);

        const reactionPopup = document.createElement("div");
        reactionPopup.className = "commentReactionPopup";

        const popupItems =
          breakdown.length
            ? breakdown
            : types.map(type => ({ type, count: null, names: [] }));

        for (const item of popupItems) {
          const visual = reactionVisual(item.type);
          const names = Array.isArray(item.names)
            ? item.names.filter(Boolean)
            : [];

          const line = document.createElement("div");
          line.className = "commentReactionPopupRow";
          line.innerHTML = `
            <span>${visual.symbol}</span>
            <span class="commentReactionPopupText">
              <span>${item.count ?? ""}</span>
              ${names.length
                ? `<span class="reactionOwnerNames">${escapeHtml(names.join(", "))}</span>`
                : ""}
            </span>`;

          reactionPopup.appendChild(line);
        }

        let commentTooltipLoading = false;
        let commentTooltipHovering = false;

        reaction.addEventListener("mouseenter", async () => {
          commentTooltipHovering = true;
          showFloatingTooltip(reaction, reactionPopup);

          const feedbackTargetID = comment.feedback_id;
          if (!feedbackTargetID || commentTooltipLoading) return;

          const cached =
            commentReactionTooltipCache.get(feedbackTargetID);

          const renderCommentTooltip = (data) => {
            const items =
              Array.isArray(data?.items) && data.items.length
                ? data.items
                : popupItems;

            reactionPopup.innerHTML = "";

            for (const item of items) {
              const visual = reactionVisual(item.type);
              const names = Array.isArray(item.names)
                ? item.names.filter(Boolean)
                : [];

              const line = document.createElement("div");
              line.className = "commentReactionPopupRow";

              const icon = document.createElement("span");
              icon.textContent = visual.symbol;

              const textWrap = document.createElement("span");
              textWrap.className = "commentReactionPopupText";

              const countLine = document.createElement("span");
              countLine.textContent =
                `${item.type}${item.count !== null && item.count !== undefined ? ` · ${item.count}` : ""}`;
              textWrap.appendChild(countLine);

              if (names.length) {
                const namesLine = document.createElement("span");
                namesLine.className = "reactionOwnerNames";
                namesLine.textContent = names.join(", ");
                textWrap.appendChild(namesLine);
              }

              line.append(icon, textWrap);
              reactionPopup.appendChild(line);
            }
          };

          if (cached) {
            renderCommentTooltip(cached);
            if (commentTooltipHovering) {
              showFloatingTooltip(reaction, reactionPopup);
            }
            return;
          }

          commentTooltipLoading = true;
          reactionPopup.innerHTML =
            `<div class="reactionTooltipLoading">Loading reactions…</div>`;

          try {
            const data = await bridgeRequest(
              "LOAD_COMMENT_REACTION_TOOLTIP",
              { feedbackTargetID }
            );

            commentReactionTooltipCache.set(
              feedbackTargetID,
              data || {}
            );

            renderCommentTooltip(data || {});
            if (commentTooltipHovering) {
              showFloatingTooltip(reaction, reactionPopup);
            }
          } catch {
            renderCommentTooltip({ items: popupItems });
            if (commentTooltipHovering) {
              showFloatingTooltip(reaction, reactionPopup);
            }
          } finally {
            commentTooltipLoading = false;
          }
        });

        reaction.addEventListener("mouseleave", () => {
          commentTooltipHovering = false;
          hideFloatingTooltip(reactionPopup);
        });

        meta.appendChild(reaction);
      }

      main.append(bubble, meta);

      let loadedReplies = Array.isArray(comment.replies)
        ? [...comment.replies]
        : [];

      const replyCount = Number(comment.replyCount || loadedReplies.length || 0);

      if (!nested && replyCount > 0) {
        const preview = comment.replyPreview || null;

        const repliesContainer = document.createElement("div");
        repliesContainer.className = "nestedReplies";
        repliesContainer.style.display = "none";

        let expanded = false;
        let loadingReplies = false;
        let replyCursor =
          comment.repliesPageInfo?.end_cursor ||
          null;
        let hasMoreReplies =
          !!comment.repliesPageInfo?.has_next_page;

        function replyKey(reply) {
          return (
            reply?.id ||
            `${reply?.user_id || ""}:${reply?.created_time || 0}:${reply?.text || ""}`
          );
        }

        function mergeReplies(incoming) {
          const map = new Map();

          for (const reply of [...loadedReplies, ...(incoming || [])]) {
            if (!reply) continue;
            const key = replyKey(reply);
            if (!key) continue;

            if (!map.has(key)) map.set(key, reply);
            else map.set(key, { ...map.get(key), ...reply });
          }

          loadedReplies = [...map.values()];
          comment.replies = loadedReplies;
        }


        function queryCandidatesFor(reply) {
          if (Array.isArray(reply?.replyQueries) && reply.replyQueries.length) {
            return reply.replyQueries;
          }

          if (reply?.feedback_id && reply?.expansionToken) {
            return [{
              feedbackID: reply.feedback_id,
              expansionToken: reply.expansionToken,
              score: 0
            }];
          }

          return [];
        }

        function orderedReplies() {
          const byId = new Map();
          for (const reply of loadedReplies) {
            if (reply?.id) byId.set(reply.id, reply);
          }

          const children = new Map();
          const roots = [];

          for (const reply of loadedReplies) {
            const parentID = reply?.direct_parent_id || "";

            if (
              parentID &&
              byId.has(parentID)
            ) {
              if (!children.has(parentID)) children.set(parentID, []);
              children.get(parentID).push(reply);
            } else {
              roots.push(reply);
            }
          }

          // Preserve Facebook's returned order within each sibling group.
          const result = [];
          const visited = new Set();

          function visit(reply) {
            const key = replyKey(reply);
            if (!key || visited.has(key)) return;
            visited.add(key);
            result.push(reply);

            for (const child of children.get(reply.id) || []) {
              visit(child);
            }
          }

          for (const root of roots) visit(root);

          // Defensive fallback for malformed/cyclic trees.
          for (const reply of loadedReplies) visit(reply);

          return result;
        }

        async function loadDescendantRepliesUntilKnownTotal() {
          if (loadedReplies.length >= replyCount) return;

          const queue = [...loadedReplies];
          const attemptedPairs = new Set();
          let guard = 0;

          while (
            queue.length &&
            loadedReplies.length < replyCount &&
            guard < 16
          ) {
            const parentReply = queue.shift();
            guard += 1;

            const childCount = Number(parentReply?.replyCount || 0);
            if (childCount <= 0) continue;

            const queries = queryCandidatesFor(parentReply);
            if (!queries.length) continue;

            for (const query of queries) {
              if (loadedReplies.length >= replyCount) break;

              const pairKey =
                `${query.feedbackID}|${query.expansionToken}`;

              if (attemptedPairs.has(pairKey)) continue;
              attemptedPairs.add(pairKey);

              try {
                // First use Facebook's native null-count request.
                let result = await bridgeRequest("LOAD_REPLIES", {
                  feedbackID: query.feedbackID,
                  expansionToken: query.expansionToken,
                  cursor: null,
                  expectedCount: null
                });

                const before = loadedReplies.length;
                const incoming = result.replies || [];
                mergeReplies(incoming);

                for (const child of incoming) {
                  if (Number(child?.replyCount || 0) > 0) {
                    queue.push(child);
                  }
                }

                if (loadedReplies.length >= replyCount) break;

                // If this nested thread was still under-filled, retry the SAME
                // valid pair with its own known child count.
                if (
                  incoming.length < childCount &&
                  loadedReplies.length <= before + incoming.length
                ) {
                  result = await bridgeRequest("LOAD_REPLIES", {
                    feedbackID: query.feedbackID,
                    expansionToken: query.expansionToken,
                    cursor: null,
                    expectedCount: childCount
                  });

                  const retryIncoming = result.replies || [];
                  mergeReplies(retryIncoming);

                  for (const child of retryIncoming) {
                    if (Number(child?.replyCount || 0) > 0) {
                      queue.push(child);
                    }
                  }
                }
              } catch (_) {
                // Try another valid query pair for this nested reply.
              }
            }
          }
        }

        function setReplyLoading(text = t("loadingReplies")) {
          repliesContainer.innerHTML = `
            <div class="replyLoading">
              <span class="replyMiniSpinner"></span>
              <span>${text}</span>
            </div>`;
          repliesContainer.style.display = "flex";
        }

        function setReplyError(message) {
          repliesContainer.innerHTML = "";
          const error = document.createElement("div");
          error.className = "replyError";
          error.textContent = message;
          repliesContainer.appendChild(error);
          repliesContainer.style.display = "flex";
        }

        async function fetchReplies(
          query,
          cursor = null,
          explicitCount = null
        ) {
          if (loadingReplies) return false;
          loadingReplies = true;

          if (!cursor) {
            setReplyLoading();
          }

          try {
            const result = await bridgeRequest("LOAD_REPLIES", {
              feedbackID: query?.feedbackID || comment.feedback_id,
              expansionToken: query?.expansionToken || comment.expansionToken,
              cursor,
              expectedCount: explicitCount
            });

            mergeReplies(result.replies || []);
            replyCursor = result.cursor || null;
            hasMoreReplies = !!result.hasNextPage;

            return true;
          } catch (error) {
            setReplyError(
              String(error?.message || error || t("couldNotLoadReplies"))
            );
            return false;
          } finally {
            loadingReplies = false;
          }
        }

        async function renderReplies() {
          repliesContainer.innerHTML = "";

          for (const reply of orderedReplies()) {
            repliesContainer.appendChild(
              makeCommentRow(reply, true, sharedPostRow)
            );
          }

          if (hasMoreReplies && replyCursor) {
            const more = document.createElement("button");
            more.className = "replyMore";
            more.textContent = t("viewMoreReplies");

            more.onclick = async () => {
              if (loadingReplies) return;

              more.disabled = true;
              more.textContent = t("loading");

              const bestQuery =
                (comment.replyQueries || [])[0] || {
                  feedbackID: comment.feedback_id,
                  expansionToken: comment.expansionToken
                };

              const ok = await fetchReplies(bestQuery, replyCursor);

              if (ok) {
                renderReplies();
              } else {
                more.disabled = false;
                more.textContent = t("viewMoreReplies");
              }
            };

            repliesContainer.appendChild(more);
          }

          repliesContainer.style.display = "flex";
        }

        async function expandReplies() {
          if (expanded) {
            expanded = false;
            repliesContainer.style.display = "none";
            return;
          }

          expanded = true;

          // The reshare response often contains ONE interesting/preview reply
          // even when the summary says "2 replies", "5 replies", etc.
          //
          // v1.4.9 only fetched Depth1CommentsListPaginationQuery when there
          // were zero loaded replies. That meant the presence of the single
          // preview reply incorrectly prevented the full reply query from
          // running, so only one reply was ever shown.
          //
          // Fetch the native full reply connection whenever the number of
          // reply bodies we currently have is smaller than Facebook's known
          // reply count. The query returns the complete edge list; mergeReplies
          // de-duplicates the already-present preview by comment ID.
          const replyQueries =
            (Array.isArray(comment.replyQueries) && comment.replyQueries.length)
              ? comment.replyQueries
              : (
                  comment.feedback_id && comment.expansionToken
                    ? [{
                        feedbackID: comment.feedback_id,
                        expansionToken: comment.expansionToken,
                        score: 0
                      }]
                    : []
                );

          if (!replyQueries.length) {
            setReplyError("Facebook did not expose a usable reply query for this comment.");
            return;
          }

          // Different renderer copies of the same comment can expose different
          // feedback ID + expansion-token pairs. Try the strongest candidate
          // first, and only try another candidate if Facebook still returned
          // fewer reply bodies than the count shown by the parent comment.
          for (const query of replyQueries) {
            if (loadedReplies.length >= replyCount) break;

            const beforeNative = loadedReplies.length;
            const ok = await fetchReplies(query, null);
            if (!ok) continue;

            if (loadedReplies.length >= replyCount) break;

            // Small/private threads sometimes under-fill the native null-count
            // request. Retry THIS SAME VALID PAIR once with the known total.
            const beforeExplicit = loadedReplies.length;
            await fetchReplies(query, null, replyCount);

            if (
              loadedReplies.length <= beforeNative &&
              loadedReplies.length <= beforeExplicit
            ) {
              continue;
            }
          }

          // Important Facebook behavior confirmed by the failing 4-reply
          // capture: the first returned reply can itself own the remaining
          // replies. Example:
          //
          // parent comment says 4 replies
          //   reply #1 depth=1, replyCount=3
          //     reply #2 depth=2
          //       reply #3 depth=2
          //         reply #4 depth=2
          //
          // A logged-in response can expose only reply #1 at first. Resolve
          // that reply's own expansion token recursively and flatten all
          // descendants into the same native-style thread.
          if (loadedReplies.length < replyCount) {
            await loadDescendantRepliesUntilKnownTotal();
          }

          await renderReplies();
        }

        if (preview?.name) {
          const summary = document.createElement("div");
          summary.className = "nativeReplySummary clickable";

          let previewAvatar;
          if (preview.avatar) {
            previewAvatar = document.createElement("img");
            previewAvatar.className = "nativeReplyAvatar";
            previewAvatar.src = preview.avatar;
            previewAvatar.alt = "";
          } else {
            previewAvatar = document.createElement("div");
            previewAvatar.className = "nativeReplyAvatarFallback";
            previewAvatar.textContent = preview.name.trim()[0] || "?";
          }

          const summaryText = document.createElement("span");
          summaryText.className = "nativeReplyText";
          summaryText.textContent =
            `${preview.name} ${t("replied")} · ${replyCount} ${replyCount === 1 ? t("reply") : t("replies")}`;

          const summaryTime = document.createElement("span");
          summaryTime.className = "nativeReplyTime";
          summaryTime.textContent = preview.created_time
            ? formatRelativeTime(preview.created_time)
            : "";

          const previewProfile =
            profileUrl(preview.profile, preview.user_id);

          let previewAvatarNode = previewAvatar;

          if (previewProfile) {
            const previewAvatarLink = document.createElement("a");
            previewAvatarLink.className = "nativeReplyProfileLink";
            previewAvatarLink.href = previewProfile;
            previewAvatarLink.target = "_blank";
            previewAvatarLink.rel = "noreferrer";
            previewAvatarLink.onclick = event => event.stopPropagation();
            previewAvatarLink.appendChild(previewAvatar);
            previewAvatarNode = previewAvatarLink;
          }

          summaryText.innerHTML = "";

          const previewName = document.createElement(
            previewProfile ? "a" : "span"
          );
          previewName.className =
            previewProfile
              ? "nativeReplyNameLink"
              : "";
          previewName.textContent = preview.name;

          if (previewProfile) {
            previewName.href = previewProfile;
            previewName.target = "_blank";
            previewName.rel = "noreferrer";
            previewName.onclick = event => event.stopPropagation();
          }

          const replySummaryText = document.createTextNode(
            ` ${t("replied")} · ${replyCount} ${replyCount === 1 ? t("reply") : t("replies")}`
          );

          summaryText.append(previewName, replySummaryText);
          summary.append(previewAvatarNode, summaryText, summaryTime);

          summary.onclick = async event => {
            if (event.target.closest("a")) return;
            await expandReplies();
          };

          main.append(summary, repliesContainer);
        } else {
          const toggle = document.createElement("button");
          toggle.className = "replyToggle";
          toggle.innerHTML =
            `<span class="replyLine">View ${replyCount} ${replyCount === 1 ? "reply" : "replies"}</span>`;

          toggle.onclick = async () => {
            await expandReplies();

            toggle.innerHTML = expanded
              ? `<span class="replyLine">Hide replies</span>`
              : `<span class="replyLine">View ${replyCount} ${replyCount === 1 ? "reply" : "replies"}</span>`;
          };

          main.append(toggle, repliesContainer);
        }
      }

      rowEl.append(avatar, main);
      return rowEl;
    }

    function renderComments(card, row, detail = null) {
      const section = card.querySelector(".commentSection");
      const list = card.querySelector(".commentList");
      const more = card.querySelector(".commentMore");

      if (!section || !list || !more) return;

      const merged = mergeCommentItems(
        row.initialComments || [],
        detail?.commentItems || []
      ).filter(comment =>
        String(comment?.text || "").trim() &&
        Number(comment?.depth || 0) <= 0 &&
        !comment?.direct_parent_id &&
        (
          !row?.post_id ||
          !comment?.post_id ||
          String(comment.post_id) === String(row.post_id)
        )
      );

      row.__fbvrMergedComments = merged;

      if (!merged.length) {
        section.style.display = "none";
        return;
      }

      section.style.display = "block";
      list.innerHTML = "";

      const sortMode =
        row.__fbvrCommentSort ||
        "relevant";

      let displayComments = [...merged];

      if (sortMode === "newest") {
        displayComments.sort(
          (a, b) => (b.created_time || 0) - (a.created_time || 0)
        );
      }

      const expanded =
        row.__fbvrCommentsExpanded === true ||
        sortMode === "all";

      const visibleCount =
        expanded
          ? displayComments.length
          : Math.min(3, displayComments.length);

      for (const comment of displayComments.slice(0, visibleCount)) {
        list.appendChild(makeCommentRow(comment, false, row));
      }

      // Only show the LOCAL "view more" control when this card already has
      // additional comments loaded in memory but they are currently collapsed.
      //
      // Do not show the old "View more comments on Facebook" fallback at all.
      // In current testing, Facebook's reshare/comment response already
      // represents the available top-level comments and replies correctly, and
      // the fallback produced unnecessary links on otherwise complete cards.
      if (!expanded && displayComments.length > visibleCount) {
        more.style.display = "block";
        more.textContent = t("viewMoreComments", {
          count: displayComments.length - visibleCount
        });
        more.onclick = () => {
          row.__fbvrCommentsExpanded = true;
          renderComments(card, row, detail);
        };
      } else {
        more.style.display = "none";
        more.onclick = null;
      }
    }

    function updateEngagement(card, row, detail = null) {
      // The initial CometReshares response is already scoped to the OUTER
      // shared post, so its engagement counts are authoritative.
      //
      // The secondary detail query may also contain an attached/original
      // story. Use detail values only to fill fields that were genuinely
      // absent from the reshare row; never overwrite a known outer count.
      const canUseDetailEngagement =
        !row.isReelReshare;

      // Reel reshares are special: the secondary collapsed-story query can
      // hydrate the ORIGINAL Reel instead of the outer share wrapper.
      //
      // For those rows, engagement shown in the card must come ONLY from the
      // outer CometReshares response. Missing values stay missing rather than
      // inheriting the original Reel's totals.
      const reactions =
        row.reactions ??
        (canUseDetailEngagement ? detail?.reactions : null) ??
        null;

      const comments =
        row.comments ??
        (canUseDetailEngagement ? detail?.comments : null) ??
        null;

      const shares =
        row.shares ??
        (canUseDetailEngagement ? detail?.shares : null) ??
        null;

      const reactionTypes = [
        ...(row.reactionTypes || []),
        ...(
          canUseDetailEngagement
            ? (detail?.reactionTypes || [])
            : []
        )
      ].filter((value, index, arr) => value && arr.indexOf(value) === index);

      const breakdownMap = new Map();
      for (const item of [
        ...(row.reactionBreakdown || []),
        ...(
          canUseDetailEngagement
            ? (detail?.reactionBreakdown || [])
            : []
        )
      ]) {
        if (!item?.type) continue;
        const previous = breakdownMap.get(item.type);
        breakdownMap.set(item.type, {
          type: item.type,
          count:
            item.count !== null && item.count !== undefined
              ? item.count
              : previous?.count ?? null,
          names: [
            ...(previous?.names || []),
            ...(item.names || [])
          ].filter((value, index, arr) => value && arr.indexOf(value) === index)
        });
      }
      const reactionBreakdown = [...breakdownMap.values()];

      const engagement = card.querySelector(".engagement");
      const reactionSide = card.querySelector(".reactionSide");
      const countSide = card.querySelector(".countSide");

      reactionSide.innerHTML = "";
      countSide.innerHTML = "";

      if (reactions !== null && Number(reactions) > 0) {
        const stack = document.createElement("span");
        stack.className = "reactionStack";

        const shownTypes =
          reactionBreakdown.length
            ? reactionBreakdown.slice(0, 3).map(x => x.type)
            : (
                reactionTypes.length
                  ? reactionTypes.slice(0, 3)
                  : ["Like"]
              );

        const feedbackTargetID =
          row.feedback_id ||
          feedbackFromPostID(row.post_id)?.feedbackID ||
          "";

        for (const type of shownTypes) {
          const visual = reactionVisual(type);
          const badge = document.createElement("span");
          badge.className = `reactionBadge ${visual.cls}`;

          const symbol = document.createElement("span");
          symbol.textContent = visual.symbol;
          badge.appendChild(symbol);

          const breakdownItem = reactionBreakdown.find(x => x.type === type);
          const reactionID =
            breakdownItem?.reactionID ||
            reactionIDFor(type);

          const localCount =
            breakdownItem?.count !== null &&
            breakdownItem?.count !== undefined
              ? Number(breakdownItem.count)
              : null;

          const tooltip = document.createElement("div");
          tooltip.className = "postReactionTooltip";
          tooltip.innerHTML = `
            <div class="postReactionTooltipTitle">
              ${visual.symbol} ${escapeHtml(type)}${localCount !== null ? ` · ${localCount}` : ""}
            </div>
            <div class="reactionTooltipLoading">${escapeHtml(t("hoverLoadNames"))}</div>`;

          let loading = false;
          let hovering = false;

          badge.addEventListener("mouseenter", async () => {
            hovering = true;
            showFloatingTooltip(badge, tooltip);

            if (!feedbackTargetID || !reactionID || loading) return;

            const cacheKey = `${feedbackTargetID}|${reactionID}`;
            const cached = postReactionTooltipCache.get(cacheKey);

            const renderTooltip = (data) => {
              const names = Array.isArray(data?.names)
                ? data.names.filter(Boolean)
                : [];

              const count =
                Number.isFinite(Number(data?.count))
                  ? Number(data.count)
                  : localCount;

              tooltip.innerHTML = "";

              const title = document.createElement("div");
              title.className = "postReactionTooltipTitle";
              title.textContent =
                `${visual.symbol} ${type}${count !== null ? ` · ${count}` : ""}`;
              tooltip.appendChild(title);

              if (names.length) {
                for (const name of names) {
                  const line = document.createElement("div");
                  line.className = "postReactionTooltipName";
                  line.textContent = name;
                  tooltip.appendChild(line);
                }

                if (count !== null && count > names.length) {
                  const more = document.createElement("div");
                  more.className = "postReactionTooltipMore";
                  more.textContent = t("andMore", {
                    count: count - names.length
                  });
                  tooltip.appendChild(more);
                }
              } else {
                const empty = document.createElement("div");
                empty.className = "postReactionTooltipName";
                empty.textContent = count ? `${count} ${type}` : type;
                tooltip.appendChild(empty);
              }
            };

            if (cached) {
              renderTooltip(cached);
              if (hovering) showFloatingTooltip(badge, tooltip);
              return;
            }

            loading = true;
            tooltip.innerHTML = `
              <div class="postReactionTooltipTitle">${visual.symbol} ${escapeHtml(type)}</div>
              <div class="reactionTooltipLoading">${escapeHtml(t("loading"))}</div>`;

            try {
              const data = await bridgeRequest("LOAD_POST_REACTION_TOOLTIP", {
                feedbackTargetID,
                reactionID
              });

              postReactionTooltipCache.set(cacheKey, data || {});
              renderTooltip(data || {});
              if (hovering) showFloatingTooltip(badge, tooltip);
            } catch {
              renderTooltip({
                count: localCount,
                names: breakdownItem?.names || []
              });
              if (hovering) showFloatingTooltip(badge, tooltip);
            } finally {
              loading = false;
            }
          });

          badge.addEventListener("mouseleave", () => {
            hovering = false;
            hideFloatingTooltip(tooltip);
          });

          stack.appendChild(badge);
        }

        const total = document.createElement("span");
        total.className = "reactionTotal";
        total.textContent = String(reactions);

        reactionSide.append(stack, total);
      }

      if (comments !== null && Number(comments) > 0) {
        const item = document.createElement("span");
        item.className = "countItem";
        item.innerHTML = `
          <span>${comments}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3C6.49 3 2 6.81 2 11.5c0 2.41 1.2 4.61 3.29 6.19L4.5 21l3.75-1.56c1.17.37 2.43.56 3.75.56 5.51 0 10-3.81 10-8.5S17.51 3 12 3Z"/>
          </svg>`;
        countSide.appendChild(item);
      }

      if (shares !== null && Number(shares) > 0) {
        const item = document.createElement("span");
        item.className = "countItem";
        item.innerHTML = `
          <span>${shares}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M21 12 13 4v5C7.5 9 4 11.5 2 16c2.8-2.1 5.8-3 11-3v5l8-6Z"/>
          </svg>`;
        countSide.appendChild(item);
      }

      const hasAnything =
        (reactions !== null && Number(reactions) > 0) ||
        (comments !== null && Number(comments) > 0) ||
        (shares !== null && Number(shares) > 0);

      engagement.classList.toggle("visible", hasAnything);
    }

    function pumpDetailQueue() {
      while (
        !closed &&
        detailActive < MAX_DETAIL_CONCURRENCY &&
        detailQueue.length
      ) {
        const task = detailQueue.shift();
        detailActive++;

        bridgeRequest("LOAD_DETAILS", {
          storyID: task.row.story_id,
          postID: task.row.post_id
        })
          .then(detail => {
            if (
              closed ||
              task.generation !== dataGeneration
            ) {
              return;
            }

            detailCache.set(task.key, detail);
            task.card.__fbvrDetail = detail;

            if (task.card.isConnected) {
              updateEngagement(task.card, task.row, detail);
              renderComments(task.card, task.row, detail);
            }
          })
          .catch(() => {
            // Counts are optional. Keep the post visible even if Facebook
            // changes this secondary persisted query.
          })
          .finally(() => {
            detailActive--;
            pumpDetailQueue();
          });
      }
    }

    function hydrateDetails(card, row) {
      const key = row.story_id || row.post_id;
      if (!key) return;

      if (detailCache.has(key)) {
        const detail = detailCache.get(key);
        card.__fbvrDetail = detail;
        updateEngagement(card, row, detail);
        renderComments(card, row, detail);
        return;
      }

      detailQueue.push({
        key,
        card,
        row,
        generation: dataGeneration
      });
      pumpDetailQueue();
    }

    detailObserver = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          detailObserver.unobserve(entry.target);
          hydrateDetails(entry.target, entry.target.__fbvrRow);
        }
      },
      {
        root: body,
        rootMargin: "450px 0px",
        threshold: 0.01
      }
    );

    function createCard(row) {
      const post = document.createElement("article");
      post.className = "post";
      post.__fbvrRow = row;

      const head = document.createElement("div");
      head.className = "postHead";

      const person = document.createElement("div");
      person.className = "person";

      const sharedProfile =
        profileUrl(row.profile, row.user_id);

      let avatarVisual;

      if (row.avatar) {
        avatarVisual = document.createElement("img");
        avatarVisual.className = "avatar";
        avatarVisual.src = row.avatar;
        avatarVisual.alt = "";
      } else {
        avatarVisual = document.createElement("div");
        avatarVisual.className = "avatarFallback";
        avatarVisual.textContent = (row.name || "?").trim()[0] || "?";
      }

      if (sharedProfile) {
        const avatarLink = document.createElement("a");
        avatarLink.className = "profileLink";
        avatarLink.href = sharedProfile;
        avatarLink.target = "_blank";
        avatarLink.rel = "noreferrer";
        avatarLink.title = t("openProfile", {
          name: row.name || "user"
        });
        avatarLink.appendChild(avatarVisual);
        person.appendChild(avatarLink);
      } else {
        person.appendChild(avatarVisual);
      }

      const who = document.createElement("div");
      who.className = "who";

      const directedTitleLine = document.createElement("div");
      directedTitleLine.className = "directedTitleLine";

      const name = document.createElement(sharedProfile ? "a" : "div");
      name.className =
        sharedProfile
          ? "name nameProfile"
          : "name";
      name.textContent = row.name || "(unknown)";

      if (sharedProfile) {
        name.href = sharedProfile;
        name.target = "_blank";
        name.rel = "noreferrer";
      }

      directedTitleLine.appendChild(name);

      if (row.isGroupShare && row.group_name) {
        const arrow = document.createElement("span");
        arrow.className = "groupArrow";
        arrow.textContent = "▸";
        directedTitleLine.appendChild(arrow);

        const groupName = document.createElement(
          row.group_url ? "a" : "span"
        );
        groupName.className = "groupDestination";
        groupName.textContent = row.group_name;

        if (row.group_url) {
          groupName.href = row.group_url;
          groupName.target = "_blank";
          groupName.rel = "noreferrer";
          groupName.title = row.group_name;
        }

        directedTitleLine.appendChild(groupName);
      }

      const sharedPostURL = postUrl(row);

      const time = document.createElement(
        sharedPostURL && sharedPostURL !== "#"
          ? "a"
          : "div"
      );
      time.className =
        sharedPostURL && sharedPostURL !== "#"
          ? "time postTimeLink"
          : "time";

      if (sharedPostURL && sharedPostURL !== "#") {
        time.href = sharedPostURL;
        time.target = "_blank";
        time.rel = "noreferrer";
        time.title = t("openSharedPost");
      }

      const timeText = document.createElement("span");
      timeText.textContent = formatRelativeTime(row.creation_time);
      time.appendChild(timeText);

      const privacySVG = privacyIconSVG(row.isPublic);
      if (privacySVG) {
        const privacy = document.createElement("span");
        privacy.className = "privacy";
        privacy.innerHTML = privacySVG;
        privacy.title =
          row.privacyDescription ||
          (row.isPublic ? t("public") : t("restrictedAudience"));
        time.appendChild(privacy);
      }

      who.append(directedTitleLine, time);
      person.appendChild(who);
      head.appendChild(person);
      post.appendChild(head);

      if (row.message) {
        const message = document.createElement("div");
        message.className = "message";
        message.textContent = row.message;
        post.appendChild(message);
      }

      const engagement = document.createElement("div");
      engagement.className = "engagement";

      const reactionSide = document.createElement("div");
      reactionSide.className = "reactionSide";

      const countSide = document.createElement("div");
      countSide.className = "countSide";

      engagement.append(reactionSide, countSide);
      post.appendChild(engagement);


      const commentSection = document.createElement("div");
      commentSection.className = "commentSection";
      commentSection.style.display = "none";

      const commentHeader = document.createElement("div");
      commentHeader.className = "commentHeader";

      const sortWrap = document.createElement("div");
      sortWrap.className = "commentSortWrap";

      const sortButton = document.createElement("button");
      sortButton.className = "commentSort";
      sortButton.type = "button";

      const sortLabel = document.createElement("span");
      sortLabel.className = "commentSortLabel";
      sortLabel.textContent = t("mostRelevant");

      const sortCaret = document.createElement("span");
      sortCaret.className = "commentSortCaret";

      sortButton.append(sortLabel, sortCaret);

      const sortMenu = document.createElement("div");
      sortMenu.className = "commentSortMenu";

      const sortOptions = [
        ["relevant", t("mostRelevant")],
        ["newest", t("newest")],
        ["all", t("allComments")]
      ];

      for (const [value, label] of sortOptions) {
        const option = document.createElement("button");
        option.type = "button";
        option.className = "commentSortOption";
        option.dataset.value = value;
        option.textContent = label;

        option.onclick = event => {
          event.stopPropagation();

          row.__fbvrCommentSort = value;

          row.__fbvrCommentsExpanded =
            value === "all";

          sortLabel.textContent = label;

          for (const item of sortMenu.querySelectorAll(".commentSortOption")) {
            item.classList.toggle(
              "selected",
              item.dataset.value === value
            );
          }

          sortMenu.classList.remove("open");
          renderComments(post, row, post.__fbvrDetail || null);
        };

        sortMenu.appendChild(option);
      }

      sortMenu
        .querySelector('[data-value="relevant"]')
        ?.classList.add("selected");

      sortButton.onclick = event => {
        event.stopPropagation();

        for (const menu of shadow.querySelectorAll(".commentSortMenu.open")) {
          if (menu !== sortMenu) menu.classList.remove("open");
        }

        sortMenu.classList.toggle("open");
      };

      sortWrap.append(sortButton, sortMenu);
      commentHeader.appendChild(sortWrap);

      const commentList = document.createElement("div");
      commentList.className = "commentList";

      const commentMore = document.createElement("button");
      commentMore.className = "commentMore";
      commentMore.style.display = "none";

      commentSection.append(commentHeader, commentList, commentMore);
      post.appendChild(commentSection);

      updateEngagement(post, row);
      renderComments(post, row);
      detailObserver.observe(post);

      return post;
    }

    function appendRows(rows) {
      for (const row of rows || []) {
        const key = row.post_id || row.story_id;
        if (!key || known.has(key)) continue;

        known.add(key);
        list.appendChild(createCard(row));
      }
    }

    function updateBottomLoader() {
      if (paginationError) {
        bottomLoader.style.display = "flex";
        bottomLoader.replaceChildren();
        const message = document.createElement("span");
        message.setAttribute("role", "alert");
        message.textContent = t("failedLoadShares");
        const retry = document.createElement("button");
        retry.type = "button";
        retry.textContent = t("retry");
        retry.onclick = () => {
          paginationError = null;
          loadMore();
        };
        bottomLoader.append(message, retry);
      } else if (loadingMore) {
        bottomLoader.style.display = "flex";
        bottomLoader.innerHTML = `<div class="spinner"></div>`;
      } else if (hasNextPage) {
        // Keep a small invisible-ish sentinel area so scrolling near it
        // triggers the next request naturally.
        bottomLoader.style.display = "flex";
        bottomLoader.innerHTML = "";
      } else {
        bottomLoader.style.display = "none";
        bottomLoader.innerHTML = "";
      }
    }

    function isNearBottom() {
      return (
        body.scrollHeight - body.scrollTop - body.clientHeight < 650
      );
    }

    async function loadMore() {
      if (
        closed ||
        refreshInProgress ||
        loadingMore ||
        paginationError ||
        !hasNextPage ||
        !cursor
      ) return;

      const generation = dataGeneration;
      const requestCursor = cursor;

      loadingMore = true;
      updateBottomLoader();

      try {
        const next = await bridgeRequest("LOAD_NEXT", {
          feedbackID: detected.feedbackID,
          cursor: requestCursor
        });

        if (
          closed ||
          generation !== dataGeneration
        ) {
          return;
        }

        if (next.hasNextPage && (!next.cursor || next.cursor === requestCursor)) {
          throw new Error("Facebook pagination did not advance.");
        }
        cursor = next.cursor;
        hasNextPage = next.hasNextPage;
        appendRows(next.rows || []);
      } catch (error) {
        if (generation === dataGeneration) {
          paginationError = error;
        }
      } finally {
        if (generation === dataGeneration) {
          loadingMore = false;
          updateBottomLoader();

          // If the list still doesn't fill the modal, or the user remains
          // near the bottom, keep paging like Facebook's scrolling dialog.
          if (!closed && !paginationError && hasNextPage && isNearBottom()) {
            setTimeout(loadMore, 0);
          }
        }
      }
    }

    body.addEventListener("scroll", () => {
      if (isNearBottom()) loadMore();
    }, { passive: true });

    async function loadInitialData({ refreshing = false } = {}) {
      const generation = ++dataGeneration;
      paginationError = null;

      if (refreshing) {
        refreshInProgress = true;
        refreshBtn?.classList.add("refreshing");
        if (refreshBtn) refreshBtn.disabled = true;

        cursor = null;
        hasNextPage = false;
        loadingMore = false;

        known.clear();
        detailCache.clear();
        detailQueue.length = 0;
        postReactionTooltipCache.clear();
        commentReactionTooltipCache.clear();

        body.scrollTop = 0;
        list.innerHTML = `
          <div class="status">
            <div class="spinner" style="margin:0 auto 12px"></div>
            ${escapeUI(t("loadingShares"))}
          </div>`;
        bottomLoader.style.display = "none";
      }

      try {
        let initial = null;
        let firstEmpty = null;
        let lastError = null;
        const tryTarget = async target => {
          try {
            const result = await bridgeRequest("LOAD_INITIAL", {
              feedbackID: target.feedbackID
            });
            if (result?.rows?.length) {
              initial = result;
              detected.feedbackID = target.feedbackID;
              detected.postID = target.postID || detected.postID;
              detected.source = target.source || detected.source;
              return true;
            }
            firstEmpty ||= { result, target };
          } catch (error) {
            lastError = error;
          }
          return false;
        };

        // Start the visible list immediately with the primary target.
        await tryTarget(detected);

        if (!initial) {
          let fallbackTargets = detected.fallbackTargets || [];
          if (detected.fallbackTargetsPromise) {
            fallbackTargets = await detected.fallbackTargetsPromise;
          } else if (detected.fallbackTargetsLoader) {
            fallbackTargets = await detected.fallbackTargetsLoader();
          }
          fallbackTargets = fallbackTargets.filter((target, index, all) =>
            target?.feedbackID && target.feedbackID !== detected.feedbackID &&
            all.findIndex(item => item?.feedbackID === target.feedbackID) === index
          );

          // Two concurrent fallbacks substantially reduce slow English media
          // cases without flooding Facebook with all candidates at once.
          for (let index = 0; index < fallbackTargets.length && !initial; index += 2) {
            const batch = fallbackTargets.slice(index, index + 2);
            const results = await Promise.all(batch.map(async target => {
              try {
                return { target, result: await bridgeRequest("LOAD_INITIAL", {
                  feedbackID: target.feedbackID
                }) };
              } catch (error) {
                return { target, error };
              }
            }));
            for (const item of results) {
              if (item.error) {
                lastError = item.error;
              } else if (item.result?.rows?.length && !initial) {
                initial = item.result;
                detected.feedbackID = item.target.feedbackID;
                detected.postID = item.target.postID || detected.postID;
                detected.source = item.target.source || detected.source;
              } else if (!item.error) {
                firstEmpty ||= { result: item.result, target: item.target };
              }
            }
          }
        }

        if (!initial && firstEmpty) {
          initial = firstEmpty.result;
          detected.feedbackID = firstEmpty.target.feedbackID;
          detected.postID = firstEmpty.target.postID || detected.postID;
          detected.source = firstEmpty.target.source || detected.source;
        }
        if (!initial) throw lastError || new Error(t("failedLoadShares"));

        if (
          closed ||
          generation !== dataGeneration
        ) {
          return;
        }

        list.innerHTML = "";

        cursor = initial.cursor;
        hasNextPage = initial.hasNextPage;
        appendRows(initial.rows || []);
        updateBottomLoader();

        if (!known.size) {
          list.innerHTML = `
            <div class="status">
              ${escapeUI(t("noVisibleReshares"))}
            </div>`;
        } else if (hasNextPage && isNearBottom()) {
          // Initial Facebook response is often only two shares. Load just
          // enough for the modal to become naturally scrollable; after that
          // scrolling controls further loading.
          setTimeout(loadMore, 0);
        }
      } catch (error) {
        if (
          closed ||
          generation !== dataGeneration
        ) {
          return;
        }

        list.innerHTML = `
          <div class="status">
            <strong style="color:var(--fbvr-text)">${escapeUI(t("failedLoadShares"))}</strong><br><br>
            ${String(error.message || error).replace(/[<>&]/g, "")}
          </div>`;
        bottomLoader.style.display = "none";
      } finally {
        if (generation === dataGeneration) {
          refreshInProgress = false;
          refreshBtn?.classList.remove("refreshing");
          if (refreshBtn) refreshBtn.disabled = false;
        }
      }
    }

    refreshData = () => loadInitialData({ refreshing: true });

    await loadInitialData();
  }

  const style=document.createElement("style");
  style.textContent=`
    .fbvr-action-clean{
      box-sizing:border-box!important;
      line-height:normal!important;
      opacity:1!important;
      visibility:visible!important;
      transform:none!important;
      z-index:2!important;
    }
    .fbvr-action-clean svg{
      width:20px!important;
      height:20px!important;
      min-width:20px!important;
      min-height:20px!important;
      display:block!important;
      fill:currentColor!important;
      opacity:1!important;
      visibility:visible!important;
      pointer-events:none!important;
    }

    .fbvr-action-clone{
      flex:0 0 auto!important;
      width:auto!important;
      min-width:28px!important;
      max-width:none!important;
      margin:0!important;
      background:transparent!important;
      overflow:visible!important;
    }
    .fbvr-action-inner{
      display:flex!important;
      align-items:center!important;
      justify-content:center!important;
      width:100%!important;
      height:100%!important;
      min-width:0!important;
      gap:0!important;
      color:inherit!important;
      pointer-events:none!important;
    }
    .fbvr-action-icon{
      width:20px!important;
      height:20px!important;
      fill:currentColor!important;
      flex:0 0 20px!important;
      opacity:1!important;
    }

    .fbvr-action-clone{
      min-width:0!important;
      width:auto!important;
      max-width:none!important;
      flex:1 1 0!important;
      overflow:hidden!important;
    }
    .fbvr-action-inner{
      width:100%!important;
      height:100%!important;
      display:flex!important;
      align-items:center!important;
      justify-content:center!important;
      gap:6px!important;
      color:inherit!important;
      pointer-events:none!important;
      min-width:0!important;
      white-space:nowrap!important;
    }
    .fbvr-action-label{
      overflow:hidden!important;
      text-overflow:ellipsis!important;
      white-space:nowrap!important;
    }

    .fbvr-inline-button{width:36px!important;height:36px!important;min-width:36px!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;border-radius:6px!important;cursor:pointer!important;color:var(--secondary-text,var(--primary-icon,#65676b))!important;margin-left:2px!important;margin-right:2px!important;user-select:none!important;position:relative!important;z-index:3!important;flex:0 0 auto!important;background:transparent!important}
    .fbvr-inline-button:hover{background:var(--hover-overlay,var(--hover-background,rgba(0,0,0,.06)))!important}
    .fbvr-inline-button svg{width:20px!important;height:20px!important;fill:currentColor!important;pointer-events:none!important}
    .fbvr-action-clone{cursor:pointer!important}
    .fbvr-action-inner{width:100%!important;height:100%!important;display:flex!important;align-items:center!important;justify-content:center!important;gap:7px!important;color:inherit!important;pointer-events:none!important}
    .fbvr-action-icon{width:20px!important;height:20px!important;fill:currentColor!important;flex:0 0 20px!important}
    .fbvr-action-label{font-size:inherit!important;font-weight:inherit!important;white-space:nowrap!important}

    .fbvr-reel-action{
      width:var(--fbvr-reel-slot-width,56px)!important;
      min-width:var(--fbvr-reel-slot-width,56px)!important;
      max-width:var(--fbvr-reel-slot-width,56px)!important;
      height:var(--fbvr-reel-slot-height,58px)!important;
      min-height:var(--fbvr-reel-slot-height,58px)!important;
      box-sizing:border-box!important;
      display:flex!important;
      flex-direction:column!important;
      align-items:center!important;
      justify-content:center!important;
      gap:2px!important;
      margin-top:var(--fbvr-reel-slot-margin-top,0)!important;
      margin-bottom:var(--fbvr-reel-slot-margin-bottom,0)!important;
      margin-left:auto!important;
      margin-right:auto!important;
      padding:0!important;
      border:0!important;
      background:transparent!important;
      cursor:pointer!important;
      user-select:none!important;
      position:relative!important;
      z-index:4!important;
      font-family:inherit!important;
      flex:0 0 auto!important;
      align-self:center!important;
    }

    .fbvr-reel-action-icon{
      width:var(--fbvr-reel-icon-size,24px)!important;
      height:var(--fbvr-reel-icon-size,24px)!important;
      min-width:var(--fbvr-reel-icon-size,24px)!important;
      min-height:var(--fbvr-reel-icon-size,24px)!important;
      display:flex!important;
      align-items:center!important;
      justify-content:center!important;
      background:transparent!important;
      color:inherit!important;
      box-sizing:border-box!important;
      flex:0 0 var(--fbvr-reel-icon-size,24px)!important;
    }

    .fbvr-reel-action:hover{
      opacity:.82!important;
    }

    .fbvr-reel-action-icon svg{
      width:var(--fbvr-reel-icon-size,24px)!important;
      height:var(--fbvr-reel-icon-size,24px)!important;
      min-width:var(--fbvr-reel-icon-size,24px)!important;
      min-height:var(--fbvr-reel-icon-size,24px)!important;
      display:block!important;
      fill:currentColor!important;
      color:inherit!important;
      pointer-events:none!important;
      filter:none!important;
    }

    .fbvr-reel-action-label{
      width:100%!important;
      min-width:0!important;
      overflow:hidden!important;
      text-overflow:ellipsis!important;
      white-space:nowrap!important;
      text-align:center!important;
      color:inherit!important;
      font-size:12px!important;
      line-height:16px!important;
      font-weight:600!important;
      text-shadow:0 1px 2px rgba(0,0,0,.55)!important;
      pointer-events:none!important;
    }
  `;
  document.documentElement.appendChild(style);

  scan(document);
  let fbvrScanTimer = null;
  function scheduleScan() {
    if (fbvrScanTimer) return;
    fbvrScanTimer = setTimeout(() => {
      fbvrScanTimer = null;
      scan(document);
    }, 250);
  }

  const observer = new MutationObserver(ms => {
    let shouldScan = false;
    for (const m of ms) {
      const target = m.target instanceof Element ? m.target : m.target.parentElement;
      if (target?.closest(".fbvr-inline-button, .fbvr-action-clean, .fbvr-reel-action")) continue;
      if (m.type === "attributes" || m.type === "characterData") {
        shouldScan = true;
        break;
      }
      for (const n of m.addedNodes) {
        if (n.nodeType === Node.TEXT_NODE) { shouldScan = true; break; }
        if (n instanceof HTMLElement) {
          if (n.classList?.contains("fbvr-action-clean") || n.classList?.contains("fbvr-inline-button") || n.classList?.contains("fbvr-reel-action")) {
            continue;
          }
          shouldScan = true;
          break;
        }
      }
      if (shouldScan) break;
    }
    if (shouldScan) scheduleScan();
  });
  observer.observe(document.documentElement, {
    childList: true, subtree: true, characterData: true, attributes: true,
    attributeFilter: ["aria-label", "title", "data-ad-rendering-role", "lang"]
  });

  // Scan immediately on scroll for dynamic feed and search items
  window.addEventListener("scroll", () => scheduleScan(), { passive: true });

  // Periodically scan for dynamic SPA updates
  // Poll the route cheaply; feed changes are covered by mutation/scroll events.
  // Reels also need occasional scans when Facebook reuses existing controls.
  let lastReelScan = 0;
  let lastInlineRepair = 0;
  setInterval(() => {
    if (document.hidden) return;
    const routeChanged = location.href !== fbvrLastURL;
    const reelDue = isReelRoute() && Date.now() - lastReelScan >= 5000;
    const inlineRepairDue = !isReelRoute() && Date.now() - lastInlineRepair >= 3000;
    if (routeChanged || reelDue || inlineRepairDue) {
      lastReelScan = Date.now();
      lastInlineRepair = Date.now();
      if (inlineRepairDue && !routeChanged) {
        // This is intentionally narrower than scan(document): Facebook can
        // recycle a feed card without an observable child insertion.
        injectExactFacebookShareButtons(document);
        injectForPost(document);
      } else {
        scheduleScan();
      }
    }
  }, 1200);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) scheduleScan();
  });
})();
