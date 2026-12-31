"""Glue Service Desk → modul standar crk_activity (Yang baru + Log aktivitas, 15 Des 2026)."""
from .auth import ROLE_LABEL, ROLES, current_user
from .core import get_db
from . import crk_activity
from .crk_activity import CRKActivity

# Jenis aktivitas khusus Service Desk: penambahan, perubahan, dan persetujuan member. Ikut tampil di filter Log aktivitas.
KIND_USER = "kelola user"
if KIND_USER not in crk_activity.KINDS:
    crk_activity.KINDS = (*crk_activity.KINDS, KIND_USER)

LOG_VIEWERS = ("Admin", "CS Lead", "Ops Director", "Ops Manager")

# Pembaruan fitur, terbaru di atas. Tambahkan entri setiap rilis fitur (perubahan teks kecil tidak perlu).
UPDATES = [
    {"id": "2026-12-31-sub-jenis-keras", "date": "2026-12-31", "title": "Sub jenis komplain baru: Keras",
     "body": "Di Catat Komplain ada sub jenis baru \"Keras\" (Product Quality, level Major) untuk cimol yang keras "
             "atau alot tetapi tidak gosong dan tidak mentah. Gosong tetap masuk Overcooked, belum matang tetap Undercooked.",
     "link": "/catat"},
    {"id": "2026-12-29-crm-supervisor-kelola-member", "date": "2026-12-29", "title": "CRM Supervisor bisa menyetujui member baru",
     "body": "CRM Supervisor sekarang bisa menyetujui atau menolak pendaftaran member baru, selain menambah user "
             "langsung. Setiap penambahan, persetujuan, penolakan, perubahan peran, penonaktifan, dan reset PIN "
             "tercatat di Log aktivitas dengan jenis \"kelola user\".",
     "link": "/pengaturan?tab=user", "roles": ["Admin", "CS Lead"]},
    {"id": "2026-12-26-sedang-online", "date": "2026-12-26", "title": "Siapa yang sedang online",
     "body": "Di Pengaturan → User ada kartu \"Sedang online\": siapa yang sedang membuka aplikasi, di halaman mana, "
             "dari perangkat apa, dan kapan user lain terakhir aktif. Kartu ini hanya terlihat oleh Admin.",
     "link": "/pengaturan?tab=user", "roles": ["Admin"]},
    {"id": "2026-12-26-manager-area-daftar", "date": "2026-12-26", "title": "Manager Area bisa daftar sendiri",
     "body": "Peran Manager Area sekarang ada di halaman daftar dan di pesan undangan WA. Saat mendaftar, Manager "
             "Area memilih area yang dipegang; Admin memeriksa area itu sebelum menyetujui. Peran ini tanpa kuota.",
     "link": "/pengaturan?tab=user", "roles": ["Admin", "CS Lead"]},
    {"id": "2026-12-26-undangan-wa", "date": "2026-12-26", "title": "Salin pesan WA untuk member baru",
     "body": "Di Pengaturan → User ada tombol baru untuk menyalin pesan WhatsApp ajakan registrasi. Isi nama dan "
             "peran member baru, pilih versi lengkap atau singkat, lalu salin atau buka langsung di WhatsApp.",
     "link": "/pengaturan?tab=user", "roles": ["Admin", "CS Lead"]},
    {"id": "2026-12-15-log", "date": "2026-12-15", "title": "Yang baru & Log aktivitas",
     "body": "Pembaruan aplikasi kini tampil saat Anda masuk, dan semua riwayatnya ada di ikon kilau di header "
             "(lonceng tetap untuk kabar case). Admin bisa membuat pengumuman untuk peran tertentu. Admin, CRM "
             "Supervisor, dan Operation Manager/Director bisa melihat Log aktivitas: siapa masuk, kapan, dari "
             "perangkat apa, dan halaman yang dibuka.",
     "link": None, "roles": None},
]

PAGES = {"/": "Dashboard", "/login": "Masuk", "/cases": "Daftar case", "/cases/:id": "Detail case", "/baru": "Case baru",
         "/meeting": "Meeting", "/rekap": "Rekap", "/kompensasi": "Kompensasi", "/harian": "Harian",
         "/pengaturan": "Pengaturan", "/integritas": "Integritas data", "/bulk": "Input massal"}

crk = CRKActivity(
    app_name="Service Desk", db=get_db, user_dep=current_user,
    ident=lambda u: (u.get("id"), u.get("name"), u.get("role")),
    is_admin=lambda u: u.get("role") == "Admin", can_view_log=lambda u: u.get("role") in LOG_VIEWERS,
    roles={r: ROLE_LABEL.get(r, r) for r in ROLES}, updates=UPDATES, page_labels=PAGES)
