import { describe, it, expect } from 'vitest';
import {
  boleh,
  bolehBukaHalaman,
  bolehUnduhLaporan,
  wajibKemampuan,
  SEMUA_PERAN,
  KETERANGAN_PERAN,
  type Kemampuan,
  type Peran,
} from './akses';

/**
 * Hak akses peran — kontrak, bukan preferensi.
 *
 * Yang diuji terutama PENGAMAT (peran "hanya melihat", ditambahkan 4 Okt 2026):
 * ia harus bisa MELIHAT dasbor/laporan/ranking, dan TIDAK BOLEH melakukan
 * satu pun tindakan yang mengubah data. Kalau ada yang lolos di sini,
 * itu berarti ada celah di server action.
 */

const SEMUA_KEMAMPUAN: Kemampuan[] = [
  'menilai',
  'mengetahui',
  'kelola_penilaian',
  'lihat_pegawai',
  'isi_monitoring',
  'lihat_monitoring',
  'usul_pegawai',
  'setujui_pegawai',
  'kelola_pegawai',
  'kelola_induk',
  'lihat_audit',
  'lihat_semua_cabang',
];

describe('PENGAMAT — hanya melihat', () => {
  it('TIDAK punya satu pun kemampuan mengubah data', () => {
    // lihat_semua_cabang adalah akses BACA, bukan hak ubah — dikecualikan.
    const hakUbah = SEMUA_KEMAMPUAN.filter((k) => k !== 'lihat_semua_cabang');
    for (const k of hakUbah) {
      expect(boleh('PENGAMAT', k), `PENGAMAT tidak boleh punya '${k}'`).toBe(false);
    }
    expect(hakUbah.length).toBeGreaterThan(0);
  });

  it('PUNYA lihat_semua_cabang (kalau tidak, tren & grafiknya kosong)', () => {
    // Bug nyata 4 Okt 2026: cakupan data ditulis sebagai `role === 'ADMIN'` di
    // tren-data.ts & grafik-batang-data.ts, sehingga pengamat terjebak melihat
    // satu cabang — penilaiannya tidak ada di sana, jadi grafiknya hilang.
    expect(boleh('PENGAMAT', 'lihat_semua_cabang')).toBe(true);
  });

  it('BISA membuka dasbor, laporan, dan ranking', () => {
    expect(bolehBukaHalaman('PENGAMAT', '/dasbor')).toBe(true);
    expect(bolehBukaHalaman('PENGAMAT', '/laporan')).toBe(true);
    expect(bolehBukaHalaman('PENGAMAT', '/laporan/ranking')).toBe(true);
    expect(bolehBukaHalaman('PENGAMAT', '/laporan/imt')).toBe(true);
  });

  it('PENGAMAT tetap boleh laporan walau PEGAWAI tidak', () => {
    // Pengamat sengaja diberi akses lintas unit; pegawai tidak.
    expect(bolehBukaHalaman('PENGAMAT', '/laporan')).toBe(true);
    expect(bolehBukaHalaman('PEGAWAI', '/laporan')).toBe(false);
  });

  it('TIDAK bisa membuka halaman kerja & data sensitif', () => {
    for (const jalur of [
      '/penilaian',
      '/persetujuan',
      '/pegawai',
      '/pengajuan-pegawai',
      '/parameter/cabang',
      '/parameter/jabatan',
      '/parameter/peran',
      '/parameter/periode',
      '/parameter/audit',
    ]) {
      expect(bolehBukaHalaman('PENGAMAT', jalur), `PENGAMAT tidak boleh buka ${jalur}`).toBe(false);
    }
  });

  it('TIDAK bisa mengunduh rekap Excel', () => {
    expect(bolehBukaHalaman('PENGAMAT', '/laporan/ekspor')).toBe(false);
  });

  it('wajibKemampuan menolak dengan pesan yang menyebut perannya', () => {
    const tolak = wajibKemampuan({ role: 'PENGAMAT' }, 'menilai');
    expect(tolak).toContain('PENGAMAT');
    expect(tolak).toContain('hanya bisa melihat');
  });

  it('tidak bisa menembus halaman penilaian per petugas (jalur tak terdaftar)', () => {
    expect(bolehBukaHalaman('PENGAMAT', '/penilaian/cmux123')).toBe(false);
  });
});

describe('peran lama tidak berubah perilakunya', () => {
  it('PEGAWAI: tanpa kemampuan, dan TIDAK boleh melihat nilai rekan kerja', () => {
    for (const k of SEMUA_KEMAMPUAN) {
      expect(boleh('PEGAWAI', k), `PEGAWAI tidak boleh punya '${k}'`).toBe(false);
    }
    expect(bolehBukaHalaman('PEGAWAI', '/dasbor')).toBe(true);

    // Bug nyata 4 Okt 2026: /laporan & /laporan/ranking dulu terbuka untuk
    // pegawai. Karena cakupannya cabang sendiri, pegawai bisa melihat nama,
    // NIP, jabatan, dan NILAI seluruh rekan sekantornya. Halaman itu kini
    // khusus peran pengawas.
    expect(bolehBukaHalaman('PEGAWAI', '/laporan')).toBe(false);
    expect(bolehBukaHalaman('PEGAWAI', '/laporan/ranking')).toBe(false);
    expect(bolehBukaHalaman('PEGAWAI', '/penilaian')).toBe(false);
  });

  it('hanya PEGAWAI yang tidak boleh membuka laporan (peran lain boleh)', () => {
    for (const r of SEMUA_PERAN) {
      const bolehLaporan = bolehBukaHalaman(r, '/laporan');
      if (r === 'PEGAWAI') {
        expect(bolehLaporan, 'PEGAWAI tidak boleh buka laporan').toBe(false);
      } else {
        expect(bolehLaporan, `${r} seharusnya boleh buka laporan`).toBe(true);
      }
    }
  });

  it('SUPERVISOR: boleh melihat staf, menilai & mengusulkan, tidak approval', () => {
    expect(boleh('SUPERVISOR', 'menilai')).toBe(true);
    expect(boleh('SUPERVISOR', 'lihat_pegawai')).toBe(true);
    expect(boleh('SUPERVISOR', 'usul_pegawai')).toBe(true);
    expect(boleh('SUPERVISOR', 'mengetahui')).toBe(false);
    expect(boleh('SUPERVISOR', 'setujui_pegawai')).toBe(false);
    expect(boleh('SUPERVISOR', 'kelola_induk')).toBe(false);
    expect(boleh('SUPERVISOR', 'lihat_audit')).toBe(false);
  });

  it('SUPERVISOR: boleh mengisi IMT, manager hanya melihat', () => {
    expect(boleh('SUPERVISOR', 'isi_monitoring')).toBe(true);
    expect(boleh('MANAGER', 'isi_monitoring')).toBe(false);
    expect(boleh('ADMIN', 'isi_monitoring')).toBe(false);
  });

  it('MANAGER: menilai + mengetahui + lihat pegawai, TIDAK kelola induk', () => {
    expect(boleh('MANAGER', 'menilai')).toBe(true);
    expect(boleh('MANAGER', 'mengetahui')).toBe(true);
    expect(boleh('MANAGER', 'lihat_pegawai')).toBe(true);
    expect(boleh('MANAGER', 'setujui_pegawai')).toBe(true);
    expect(boleh('MANAGER', 'kelola_induk')).toBe(false);
    expect(boleh('MANAGER', 'lihat_audit')).toBe(false);
    expect(bolehBukaHalaman('MANAGER', '/parameter/periode')).toBe(false);
  });

  it('ADMIN: punya semua kemampuan', () => {
    for (const k of SEMUA_KEMAMPUAN) {
      if (k === 'isi_monitoring') continue;
      expect(boleh('ADMIN', k), `ADMIN harus punya '${k}'`).toBe(true);
    }
    expect(boleh('ADMIN', 'isi_monitoring')).toBe(false);
    for (const jalur of Object.keys({ a: 1 })) void jalur;
    expect(bolehBukaHalaman('ADMIN', '/parameter/audit')).toBe(true);
    expect(bolehBukaHalaman('ADMIN', '/laporan/ekspor')).toBe(true);
  });
});

describe('cakupan lintas cabang (lihat_semua_cabang)', () => {
  it('diberikan ke ADMIN dan PENGAMAT, bukan Manager/Supervisor', () => {
    expect(boleh('ADMIN', 'lihat_semua_cabang')).toBe(true);
    expect(boleh('PENGAMAT', 'lihat_semua_cabang')).toBe(true);
    expect(boleh('MANAGER', 'lihat_semua_cabang')).toBe(false);
  });

  it('TIDAK diberikan ke PEGAWAI dan SUPERVISOR (tetap cabangnya sendiri)', () => {
    expect(boleh('PEGAWAI', 'lihat_semua_cabang')).toBe(false);
    expect(boleh('SUPERVISOR', 'lihat_semua_cabang')).toBe(false);
  });

  it('tidak ada peran yang mendapatkannya tanpa niat (cek menyeluruh)', () => {
    const punya = SEMUA_PERAN.filter((r) => boleh(r, 'lihat_semua_cabang'));
    expect(punya.sort()).toEqual(['ADMIN', 'PENGAMAT']);
  });
});

describe('bolehBukaHalaman — pencocokan jalur', () => {
  it('aturan terpanjang yang menang (/laporan/ranking bukan /laporan)', () => {
    // /laporan untuk peran pengawas, /laporan/ekspor lebih sempit lagi
    expect(bolehBukaHalaman('SUPERVISOR', '/laporan')).toBe(true);
    expect(bolehBukaHalaman('SUPERVISOR', '/laporan/ekspor')).toBe(true);
    expect(bolehBukaHalaman('PENGAMAT', '/laporan')).toBe(true);
    expect(bolehBukaHalaman('PENGAMAT', '/laporan/ekspor')).toBe(false);
    expect(bolehBukaHalaman('PEGAWAI', '/laporan')).toBe(false);
  });

  it('mengabaikan query string dan garis miring di ujung', () => {
    expect(bolehBukaHalaman('PENGAMAT', '/dasbor?periode=abc')).toBe(true);
    expect(bolehBukaHalaman('PENGAMAT', '/laporan/')).toBe(true);
    expect(bolehBukaHalaman('PENGAMAT', '/penilaian?periode=x')).toBe(false);
    expect(bolehBukaHalaman('PEGAWAI', '/laporan/?periode=x')).toBe(false);
  });

  it('jalur tak terdaftar: hanya yang boleh menilai (halaman penilaian per petugas)', () => {
    expect(bolehBukaHalaman('SUPERVISOR', '/penilaian/cmux123')).toBe(true);
    expect(bolehBukaHalaman('MANAGER', '/penilaian/cmux123')).toBe(true);
    expect(bolehBukaHalaman('PEGAWAI', '/penilaian/cmux123')).toBe(false);
    expect(bolehBukaHalaman('PENGAMAT', '/penilaian/cmux123')).toBe(false);
  });
});

describe('wajibKemampuan', () => {
  it('menolak sesi kosong', () => {
    expect(wajibKemampuan(null, 'menilai')).toContain('Sesi habis');
  });

  it('mengizinkan yang berhak', () => {
    expect(wajibKemampuan({ role: 'ADMIN' }, 'kelola_induk')).toBeNull();
    expect(wajibKemampuan({ role: 'SUPERVISOR' }, 'menilai')).toBeNull();
  });

  it('menolak peran tak dikenal (jangan pernah loloskan default)', () => {
    expect(wajibKemampuan({ role: 'PERAN_ASING' }, 'menilai')).not.toBeNull();
    expect(boleh('PERAN_ASING', 'menilai')).toBe(false);
  });
});

describe('otorisasi export laporan', () => {
  it('menolak PEGAWAI mengunduh ranking yang halaman web-nya tidak boleh dibuka', () => {
    expect(bolehUnduhLaporan({ role: 'PEGAWAI', harusGantiPassword: false }, '/laporan/ranking')).toBe(false);
  });

  it('menolak semua export sebelum password awal diganti', () => {
    expect(bolehUnduhLaporan({ role: 'ADMIN', harusGantiPassword: true }, '/laporan/ranking')).toBe(false);
  });

  it('mengizinkan PENGAMAT mengunduh ranking yang boleh dibaca', () => {
    expect(bolehUnduhLaporan({ role: 'PENGAMAT', harusGantiPassword: false }, '/laporan/ranking')).toBe(true);
  });
});

describe('daftar & keterangan peran', () => {
  it('PENGAMAT terdaftar di SEMUA_PERAN dan punya keterangan', () => {
    expect(SEMUA_PERAN).toContain('PENGAMAT');
    expect(KETERANGAN_PERAN.PENGAMAT.length).toBeGreaterThan(10);
  });

  it('setiap peran di SEMUA_PERAN punya keterangan (tidak ada yang kosong)', () => {
    for (const p of SEMUA_PERAN) {
      expect(KETERANGAN_PERAN[p as Peran], `keterangan ${p} kosong`).toBeTruthy();
    }
  });

  it('urutan SEMUA_PERAN dari tersempit ke terluas (dipakai halaman /parameter/peran)', () => {
    expect(SEMUA_PERAN[0]).toBe('PEGAWAI');
    expect(SEMUA_PERAN[SEMUA_PERAN.length - 1]).toBe('ADMIN');
  });

  it('tidak ada peran ganda di daftar', () => {
    expect(new Set(SEMUA_PERAN).size).toBe(SEMUA_PERAN.length);
  });
});
