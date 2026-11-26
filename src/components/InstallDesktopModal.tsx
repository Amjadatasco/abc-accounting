import React from 'react';

interface InstallDesktopModalProps {
  isOpen: boolean;
  onClose: () => void;
  deferredPrompt: any;
}

export const InstallDesktopModal: React.FC<InstallDesktopModalProps> = ({
  isOpen,
  onClose,
  deferredPrompt
}) => {
  const [installStatus, setInstallStatus] = React.useState<string | null>(null);

  if (!isOpen) return null;

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      try {
        deferredPrompt.prompt();
        const choiceResult = await deferredPrompt.userChoice;
        if (choiceResult.outcome === 'accepted') {
          setInstallStatus('✓ تم قبول التثبيت بنجاح! يتم الآن تثبيت البرنامج على جهازك.');
        } else {
          setInstallStatus('تم إلغاء التثبيت من قبلك.');
        }
      } catch (err) {
        console.error(err);
      }
    }
  };

  return (
    <div className="modal-overlay" style={{ zIndex: 10000 }}>
      <div className="modal-content modal-lg" style={{ maxWidth: '720px', maxHeight: '90vh', overflowY: 'auto' }}>
        
        {/* Modal Header */}
        <div className="modal-header" style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '0.85rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <span style={{ fontSize: '1.8rem' }}>💻</span>
            <div>
              <h3 style={{ margin: 0, fontWeight: 900, color: '#0f172a', fontSize: '1.25rem' }}>
                تثبيت وتشغيل ABC المحاسب كبرنامج على الكمبيوتر
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                لتشغيل البرنامج في نافذة مستقلة وبدون متصفح ولضمان حفظ سجلاتك وأمانها 100%
              </p>
            </div>
          </div>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        {/* Modal Body */}
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', paddingTop: '1.25rem' }}>
          
          {installStatus && (
            <div style={{
              padding: '0.85rem 1rem',
              backgroundColor: '#f0fdf4',
              border: '1.5px solid #86efac',
              borderRadius: '8px',
              color: '#15803d',
              fontWeight: 700,
              fontSize: '0.9rem'
            }}>
              {installStatus}
            </div>
          )}

          {/* Quick One-Click PWA Install (if browser fired prompt) */}
          {deferredPrompt && (
            <div style={{
              backgroundColor: '#eff6ff',
              border: '2px solid #3b82f6',
              borderRadius: '10px',
              padding: '1.25rem',
              textAlign: 'center'
            }}>
              <h4 style={{ margin: '0 0 0.5rem', fontSize: '1.1rem', fontWeight: 800, color: '#1d4ed8' }}>
                🚀 التثبيت السريع الفوري بنقرة واحدة
              </h4>
              <p style={{ fontSize: '0.85rem', color: '#334155', margin: '0 0 1rem' }}>
                متصفحك جاهز الآن لتثبيت البرنامج مباشرة كأيقونة على سطح المكتب وشريط المهام.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleInstallClick}
                style={{
                  padding: '0.75rem 2rem',
                  fontSize: '1rem',
                  fontWeight: 900,
                  backgroundColor: '#2563eb'
                }}
              >
                📲 اضغط هنا لتثبيت البرنامج على الكمبيوتر الآن
              </button>
            </div>
          )}

          {/* Method 1: Manual Install from Edge / Chrome (3 dots menu) */}
          <div style={{
            backgroundColor: '#ffffff',
            border: '1.5px solid #cbd5e1',
            borderRadius: '10px',
            padding: '1.25rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
              <span style={{ fontSize: '1.3rem' }}>⚡</span>
              <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>
                طريقة التثبيت من قائمة المتصفح (Chrome أو Edge):
              </h4>
            </div>
            <p style={{ fontSize: '0.85rem', color: '#475569', marginBottom: '1rem', lineHeight: 1.6 }}>
              إذا لم تظهر الأيقونة تلقائياً في شريط العنوان، يمكنك تثبيت البرنامج في 5 ثوانٍ عبر الخطوات البسيطة التالية:
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', backgroundColor: '#f8fafc', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <span style={{ width: '26px', height: '26px', backgroundColor: '#2563eb', color: 'white', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '0.85rem', flexShrink: 0 }}>
                  1
                </span>
                <div style={{ fontSize: '0.86rem', color: '#1e293b' }}>
                  اضغط على زر القائمة <strong>(الثلاث نقاط ⋮)</strong> الموجود في أعلى يمين المتصفح (بجانب صورتك).
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', backgroundColor: '#f8fafc', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <span style={{ width: '26px', height: '26px', backgroundColor: '#2563eb', color: 'white', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '0.85rem', flexShrink: 0 }}>
                  2
                </span>
                <div style={{ fontSize: '0.86rem', color: '#1e293b' }}>
                  مرر مؤشر الماوس على خيار <strong>"تطبيقات" أو "الحفظ والمشاركة" (Apps / Save and share)</strong>.
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start', backgroundColor: '#f8fafc', padding: '0.75rem 1rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <span style={{ width: '26px', height: '26px', backgroundColor: '#2563eb', color: 'white', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: '0.85rem', flexShrink: 0 }}>
                  3
                </span>
                <div style={{ fontSize: '0.86rem', color: '#1e293b' }}>
                  انقر على <strong>"تثبيت هذا الموقع كتطبيق" (Install this site as an app)</strong> ثم اختر <strong>تثبيت (Install)</strong>.
                </div>
              </div>
            </div>

            <div style={{ marginTop: '0.85rem', padding: '0.65rem 0.85rem', backgroundColor: '#f0fdf4', borderRadius: '6px', border: '1px solid #bbf7d0', fontSize: '0.82rem', color: '#166534', fontWeight: 700 }}>
              ✓ سيفتح البرنامج فوراً في نافذة تطبيق مستقلة وتظهر أيقونته على سطح المكتب لديك ويعمل بدون إنترنت!
            </div>
          </div>

          {/* Method 2: Native Portable EXE on user's current PC */}
          <div style={{
            backgroundColor: '#faf5ff',
            border: '1.5px solid #d8b4fe',
            borderRadius: '10px',
            padding: '1.25rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.65rem' }}>
              <span style={{ fontSize: '1.3rem' }}>📦</span>
              <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#6b21a8' }}>
                برنامج الويندوز التنفيذي المحمول (.exe) الموجود بجهازك:
              </h4>
            </div>
            <p style={{ fontSize: '0.85rem', color: '#475569', marginBottom: '0.85rem', lineHeight: 1.6 }}>
              إذا كنت تعمل على جهاز الكمبيوتر الذي تم بناء النظام عليه، فقد تم تجهيز الملف التنفيذي ووضعه على جهازك مباشرة:
            </p>

            <div style={{ backgroundColor: '#ffffff', padding: '0.85rem 1rem', borderRadius: '8px', border: '1px solid #e9d5ff', marginBottom: '0.75rem' }}>
              <div style={{ fontSize: '0.82rem', color: '#6b21a8', fontWeight: 800, marginBottom: '0.25rem' }}>
                🖥️ اختصار سطح المكتب (موجود حالياً على شاشة الكمبيوتر لديك):
              </div>
              <div style={{ direction: 'ltr', textAlign: 'left', fontSize: '0.8rem', fontWeight: 700, color: '#1e293b', backgroundColor: '#f1f5f9', padding: '0.35rem 0.6rem', borderRadius: '4px' }}>
                Desktop\ABC-Accounting.lnk
              </div>
            </div>

            <div style={{ backgroundColor: '#ffffff', padding: '0.85rem 1rem', borderRadius: '8px', border: '1px solid #e9d5ff' }}>
              <div style={{ fontSize: '0.82rem', color: '#6b21a8', fontWeight: 800, marginBottom: '0.25rem' }}>
                📁 مسار ملف البرنامج المحمول الكامل (.exe):
              </div>
              <div style={{ direction: 'ltr', textAlign: 'left', fontSize: '0.8rem', fontWeight: 700, color: '#1e293b', backgroundColor: '#f1f5f9', padding: '0.35rem 0.6rem', borderRadius: '4px', wordBreak: 'break-all' }}>
                dist-electron\ABC المحاسب 1.0.0.exe
              </div>
            </div>
          </div>

          {/* Backup & Data Security Note */}
          <div style={{
            backgroundColor: '#fffbeb',
            border: '1.5px solid #fde68a',
            borderRadius: '10px',
            padding: '1rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem'
          }}>
            <span style={{ fontSize: '1.6rem' }}>🛡️</span>
            <div style={{ fontSize: '0.84rem', color: '#92400e', lineHeight: 1.5 }}>
              <strong>ضمان حفظ البيانات 100%:</strong> في كل الأحوال، جميع سجلاتك المالية تُحفظ وتُشفر بشكل دائم داخل جهازك، وبإمكانك في أي وقت الضغط على زر <strong>"تنزيل نسخة احتياطية"</strong> لحفظ نسخة كاملة من فواتيرك وحساباتك بملف على جهازك.
            </div>
          </div>

        </div>

        {/* Modal Footer */}
        <div className="modal-footer" style={{ borderTop: '1px solid #e2e8f0', paddingTop: '0.85rem', display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-outline" onClick={onClose} style={{ fontWeight: 700 }}>
            إغلاق
          </button>
        </div>

      </div>
    </div>
  );
};
