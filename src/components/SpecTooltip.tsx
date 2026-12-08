import { useEffect, useRef, useState } from 'react';

export interface TechTermEntry {
  term: string;
  aliases?: string[];
  description: string;
}

export const TECH_GLOSSARY: TechTermEntry[] = [
  {
    term: 'Rapid Trigger',
    description:
      'Tuşun sabit bir noktaya dönmesini beklemeden parmağı milimetrik kaldırdığın anda sıfırlanıp yeniden basılmasını sağlayan manyetik teknoloji.',
  },
  {
    term: 'Hall Effect',
    description:
      'Fiziksel metal temas yerine manyetik alanla tuş mesafesini ölçen, aşınmasız ve ayarlanabilir aktivasyonlu switch teknolojisi.',
  },
  {
    term: 'Polling Rate',
    aliases: ['8000Hz', '4000Hz', '8K Hz', '4K Hz'],
    description:
      'Ekipmanın bilgisayara saniyede kaç kez veri gönderdiğini belirtir; örneğin 8000Hz ile giriş gecikmesi 0.125 ms seviyesine iner.',
  },
  {
    term: 'QD-OLED',
    description:
      'Kuantum nokta katmanıyla güçlendirilmiş OLED panel; 0.03 ms tepki süresi, sonsuz siyah kontrastı ve çok yüksek renk hacmi sunar.',
  },
  {
    term: 'WOLED',
    description:
      'Beyaz alt piksel destekli OLED panel teknolojisi; 0.03 ms anlık tepki süresi, sıfır ghosting ve gerçek siyah performansı verir.',
  },
  {
    term: 'OLED',
    description:
      'Her pikselin kendi ışığını ürettiği, arka aydınlatmasız panel teknolojisi; neredeyse sıfır tepki süresi ve sonsuz kontrast sağlar.',
  },
  {
    term: 'Fast IPS',
    aliases: ['IPS'],
    description:
      'Geniş görüş açısı ve canlı renk doğruluğunu düşük tepki süresiyle birleştiren, oyun ve günlük kullanım için dengeli LCD panel tipi.',
  },
  {
    term: 'DyAc',
    aliases: ['DyAc 2', 'DyAc+'],
    description:
      'BenQ Zowie monitörlerde arka aydınlatmayı senkronize kırparak hızlı kamera dönüşlerindeki hareket bulanıklığını azaltan netlik teknolojisi.',
  },
  {
    term: 'G-Sync',
    aliases: ['G-SYNC'],
    description:
      'NVIDIA ekran kartının FPS değeriyle monitör yenileme hızını eşitleyerek görüntü yırtılmasını (tearing) ve takılmayı önleyen teknoloji.',
  },
  {
    term: 'FreeSync',
    description:
      'Ekran kartı kare hızıyla monitör Hz değerini dinamik senkronize ederek yırtılmasız ve akıcı görüntü sağlayan uyarlanabilir yenileme teknolojisi.',
  },
  {
    term: 'Hot-Swap',
    description:
      'Lehim yapmadan klavye switchlerini söküp farklı mekanik switchlerle saniyeler içinde değiştirmeye imkân tanıyan soket yapısı.',
  },
  {
    term: 'TKL',
    description:
      'Tenkeyless (numpadsiz) kompakt klavye düzeni; F-tuşlarını ve ok tuşlarını korurken fare için daha geniş masa alanı bırakır.',
  },
  {
    term: 'PTFE',
    description:
      'Düşük sürtünme katsayısına sahip saf teflon malzeme; oyuncu farelerinin mousepad üzerinde pürüzsüz ve takılmadan kaymasını sağlar.',
  },
  {
    term: 'DPI',
    description:
      'Farenin 1 inç hareket ettiğinde ekranda kaç piksel ilerleyeceğini belirleyen optik sensör hassasiyet ölçüsü.',
  },
  {
    term: 'ANC',
    aliases: ['Aktif Gürültü Engelleme'],
    description:
      'Dış ortamdaki fan, trafik ve ortam uğultularını ters ses dalgalarıyla aktif olarak bastıran gürültü engelleme teknolojisi.',
  },
  {
    term: 'IEM',
    description:
      'Kulak kanalına oturan monitör kulaklık (In-Ear Monitor); yüksek pasif ses yalıtımı ve keskin yön tayini sunar.',
  },
  {
    term: 'GTG',
    description:
      'Gray-to-Gray: Bir pikselin bir gri tonundan diğerine geçiş süresini milisaniye cinsinden ölçen standart monitör tepki ölçütü.',
  },
];

// Build lookup map & single compiled regex sorted by descending pattern length
const TERM_MAP = new Map<string, { title: string; description: string }>();
const ALL_PATTERNS: string[] = [];

for (const entry of TECH_GLOSSARY) {
  const keys = [entry.term, ...(entry.aliases ?? [])];
  for (const key of keys) {
    TERM_MAP.set(key.toLowerCase(), {
      title: entry.term,
      description: entry.description,
    });
    ALL_PATTERNS.push(key);
  }
}

ALL_PATTERNS.sort((a, b) => b.length - a.length);

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const MATCH_REGEX = new RegExp(
  `(?<![A-Za-z0-9ğüşöçıİĞÜŞÖÇ])(${ALL_PATTERNS.map(escapeRegex).join('|')})(?![A-Za-z0-9ğüşöçıİĞÜŞÖÇ])`,
  'gi'
);

interface SpecTooltipProps {
  term: string;
  description: string;
  children: React.ReactNode;
}

export function SpecTooltip({ term, description, children }: SpecTooltipProps) {
  const [open, setOpen] = useState(false);
  const [align, setAlign] = useState<'center' | 'left' | 'right'>('center');
  const wrapperRef = useRef<HTMLSpanElement>(null);

  const computeAlignment = () => {
    const rect = wrapperRef.current?.getBoundingClientRect();
    if (!rect) return;
    if (rect.left < 160) setAlign('left');
    else if (window.innerWidth - rect.right < 160) setAlign('right');
    else setAlign('center');
  };

  const handleOpen = () => {
    computeAlignment();
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const alignClass =
    align === 'left'
      ? 'left-0'
      : align === 'right'
        ? 'right-0'
        : 'left-1/2 -translate-x-1/2';

  return (
    <span
      ref={wrapperRef}
      className="relative inline-block"
      onMouseEnter={handleOpen}
      onMouseLeave={() => setOpen(false)}
    >
      <span
        role="button"
        tabIndex={0}
        aria-label={`${term} açıklaması`}
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          computeAlignment();
          setOpen((prev) => !prev);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            computeAlignment();
            setOpen((prev) => !prev);
          }
        }}
        className="border-b border-dotted border-zinc-400 hover:border-[#F5E17A] hover:text-[#F5E17A] transition-colors cursor-help"
      >
        {children}
      </span>

      {open && (
        <span
          role="tooltip"
          className={`absolute bottom-full ${alignClass} mb-2 z-50 w-64 rounded-xl border border-zinc-700 bg-[#0A0A0A] px-3.5 py-2.5 text-left shadow-xl pointer-events-none`}
        >
          <span className="block text-[11px] font-bold text-[#F5E17A] mb-0.5 font-sans">
            {term}
          </span>
          <span className="block text-[11px] font-normal leading-relaxed text-zinc-200 font-sans whitespace-normal">
            {description}
          </span>
        </span>
      )}
    </span>
  );
}

interface SpecTooltipTextProps {
  text: string;
}

/**
 * Automatically wraps any recognized gaming hardware technical terms inside `text`
 * with an interactive dotted-underline `SpecTooltip`.
 */
export function SpecTooltipText({ text }: SpecTooltipTextProps) {
  if (!text) return null;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  MATCH_REGEX.lastIndex = 0;

  while ((match = MATCH_REGEX.exec(text)) !== null) {
    const start = match.index;
    const matchedText = match[0];

    if (start > lastIndex) {
      nodes.push(text.slice(lastIndex, start));
    }

    const info = TERM_MAP.get(matchedText.toLowerCase());
    if (info) {
      nodes.push(
        <SpecTooltip key={`${start}-${matchedText}`} term={info.title} description={info.description}>
          {matchedText}
        </SpecTooltip>
      );
    } else {
      nodes.push(matchedText);
    }

    lastIndex = start + matchedText.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return <>{nodes}</>;
}
