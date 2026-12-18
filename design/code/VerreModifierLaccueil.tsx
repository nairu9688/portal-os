"use client";

function VerreModifierLaccueil() {
  return (
    <div className="flex h-full w-full flex-col items-start overflow-hidden bg-[#1b2230] relative font-['Inter']">
      <img
        className="w-full flex-none absolute inset-0 h-full object-cover"
        src="../wallpapers/verre-graphite.jpg"
      />
      <div className="flex items-start bg-[#0b0f1859] absolute inset-0" />
      <div className="flex w-full gap-5 px-5 py-5 h-full items-stretch relative">
        <div className="flex min-w-[0px] grow shrink-0 basis-0 flex-col gap-4 self-stretch items-stretch">
          <div className="flex w-full items-center justify-between px-1 flex-none">
            <div className="flex flex-col items-start">
              <span className="font-['Inter'] text-[26px] font-[700] leading-[32px] text-[#ffffff]">
                Modifier l&#39;accueil
              </span>
              <span className="font-['Inter'] text-[17px] font-[500] leading-[22px] text-[#ffffffb3]">
                Touche un widget pour changer sa taille, glisse-le pour le
                déplacer
              </span>
            </div>
            <div className="flex h-14 items-center bg-[#ffffff] px-7 rounded-full">
              <span className="font-['Inter'] text-[19px] font-[700] leading-[24px] text-[#1b2230]">
                Terminé
              </span>
            </div>
          </div>
          <div className="flex min-h-[0px] w-full grow shrink-0 basis-0 gap-3.5 items-stretch">
            <div className="flex w-[402px] flex-none flex-col items-start justify-between rounded-[34px] border-[3px] border-solid border-[#ffffff] bg-[#ffffff29] px-5 py-5 backdrop-blur-2xl relative">
              <div className="flex h-9 w-9 flex-none items-center justify-center bg-[#e5484d] absolute -top-3 -left-3 rounded-full">
                <span className="font-['Inter'] text-[24px] font-[700] leading-[24px] text-[#ffffff]">
                  −
                </span>
              </div>
              <span className="font-['Inter'] text-[88px] font-[600] leading-[84px] tracking-[-0.045454545454545456em] text-[#ffffff]">
                7:42
              </span>
              <div className="flex items-center gap-1 bg-[#00000059] px-1 py-1 rounded-full">
                <span className="font-['Inter'] text-[17px] font-[600] leading-[22px] text-[#ffffffcc] px-4 py-2">
                  Petit
                </span>
                <span className="font-['Inter'] text-[17px] font-[700] leading-[22px] text-[#1b2230] rounded-full bg-white px-4 py-2">
                  Moyen
                </span>
                <span className="font-['Inter'] text-[17px] font-[600] leading-[22px] text-[#ffffffcc] px-4 py-2">
                  Grand
                </span>
              </div>
              <div className="flex h-7 w-7 flex-none items-start rounded-br-[14px] border-r-[3px] border-b-[3px] border-solid border-[#ffffff] absolute bottom-3 right-3" />
            </div>
            <div className="flex w-[194px] flex-none flex-col items-start justify-between rounded-[34px] border border-solid border-[#ffffff4d] bg-[#1b2a5cd9] px-5 py-5 backdrop-blur-2xl relative">
              <div className="flex h-9 w-9 flex-none items-center justify-center bg-[#5a6170] absolute -top-3 -left-3 rounded-full">
                <span className="font-['Inter'] text-[24px] font-[700] leading-[24px] text-[#ffffff]">
                  −
                </span>
              </div>
              <span className="font-['Inter'] text-[18px] font-[600] leading-[23px] text-[#ffffff]">
                DS de maths
              </span>
              <span className="font-['Inter'] text-[40px] font-[600] leading-[42px] tracking-tight text-[#ffffff]">
                6 h 18
              </span>
            </div>
            <div className="flex w-[194px] flex-none flex-col items-start justify-between rounded-[34px] border border-solid border-[#ffffff4d] bg-[#ffffff24] px-5 py-5 backdrop-blur-2xl relative">
              <div className="flex h-9 w-9 flex-none items-center justify-center bg-[#5a6170] absolute -top-3 -left-3 rounded-full">
                <span className="font-['Inter'] text-[24px] font-[700] leading-[24px] text-[#ffffff]">
                  −
                </span>
              </div>
              <span className="font-['Inter'] text-[18px] font-[600] leading-[23px] text-[#ffffff]">
                Versailles
              </span>
              <span className="font-['Inter'] text-[56px] font-[300] leading-[56px] text-[#ffffff]">
                6°
              </span>
            </div>
          </div>
          <div className="flex min-h-[0px] w-full grow shrink-0 basis-0 gap-3.5 items-stretch">
            <div className="flex w-[402px] flex-none flex-col items-start gap-3 rounded-[34px] border border-solid border-[#ffffff4d] bg-[#ffffff24] px-5 py-5 backdrop-blur-2xl relative">
              <div className="flex h-9 w-9 flex-none items-center justify-center bg-[#5a6170] absolute -top-3 -left-3 rounded-full">
                <span className="font-['Inter'] text-[24px] font-[700] leading-[24px] text-[#ffffff]">
                  −
                </span>
              </div>
              <span className="font-['Inter'] text-[18px] font-[600] leading-[23px] text-[#ffffffbf]">
                Aujourd&#39;hui
              </span>
              <span className="font-['Inter'] text-[20px] font-[600] leading-[26px] text-[#ffffff]">
                8:00 Histoire-géo
              </span>
              <span className="font-['Inter'] text-[20px] font-[600] leading-[26px] text-[#ffffff]">
                10:30 Oral d&#39;anglais
              </span>
              <span className="font-['Inter'] text-[20px] font-[700] leading-[26px] text-[#ffffff] rounded-[12px] bg-[#1B2A5C]/85 px-2 py-0.5">
                14:00 DS de maths
              </span>
            </div>
            <div className="flex w-[402px] flex-none flex-col items-start gap-3 rounded-[34px] border border-solid border-[#ffffff4d] bg-[#ffffff24] px-5 py-5 backdrop-blur-2xl relative">
              <div className="flex h-9 w-9 flex-none items-center justify-center bg-[#5a6170] absolute -top-3 -left-3 rounded-full">
                <span className="font-['Inter'] text-[24px] font-[700] leading-[24px] text-[#ffffff]">
                  −
                </span>
              </div>
              <span className="font-['Inter'] text-[18px] font-[600] leading-[23px] text-[#ffffffbf]">
                Assistant · Claude
              </span>
              <span className="font-['Inter'] text-[22px] font-[700] leading-[28px] text-[#ffffff]">
                Deux DS cette semaine
              </span>
              <span className="font-['Inter'] text-[18px] font-[400] leading-[25px] text-[#ffffffd9]">
                Maths aujourd&#39;hui, éco mardi.
              </span>
            </div>
          </div>
          <div className="flex h-24 w-full flex-none items-center justify-center gap-3 rounded-[32px] border-2 border-dashed border-[#ffffff66]">
            <span className="font-['Inter'] text-[30px] font-[300] leading-[30px] text-[#ffffffcc]">
              +
            </span>
            <span className="font-['Inter'] text-[19px] font-[600] leading-[24px] text-[#ffffffcc]">
              Dépose un widget ici
            </span>
          </div>
        </div>
        <div className="flex w-[400px] flex-none flex-col gap-4 self-stretch rounded-[36px] border border-solid border-[#ffffff4d] bg-[#121826b3] px-5 py-5 shadow-[inset_0px_1px_1px_0px_#ffffff66,0px_16px_48px_0px_#00000066] items-stretch backdrop-blur-2xl">
          <span className="font-['Inter'] text-[26px] font-[700] leading-[32px] text-[#ffffff]">
            Widgets
          </span>
          <div className="flex h-12 w-full flex-none items-center bg-[#ffffff1a] px-5 rounded-full">
            <span className="font-['Inter'] text-[18px] font-[500] leading-[23px] text-[#ffffff8c]">
              Rechercher un widget
            </span>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2">
            <span className="font-['Inter'] text-[16px] font-[700] leading-[20px] text-[#1b2230] rounded-full bg-white px-4 py-2">
              Tout
            </span>
            <span className="font-['Inter'] text-[16px] font-[600] leading-[20px] text-[#ffffff] rounded-full bg-white/10 px-4 py-2">
              Prépa
            </span>
            <span className="font-['Inter'] text-[16px] font-[600] leading-[20px] text-[#ffffff] rounded-full bg-white/10 px-4 py-2">
              Infos
            </span>
            <span className="font-['Inter'] text-[16px] font-[600] leading-[20px] text-[#ffffff] rounded-full bg-white/10 px-4 py-2">
              Médias
            </span>
            <span className="font-['Inter'] text-[16px] font-[600] leading-[20px] text-[#ffffff] rounded-full bg-white/10 px-4 py-2">
              Maison
            </span>
          </div>
          <div className="flex min-h-[0px] w-full grow shrink-0 basis-0 flex-col gap-2 overflow-hidden items-stretch">
            <div className="flex w-full items-center gap-3 rounded-[22px] bg-[#ffffff12] px-3 py-3">
              <div className="flex h-12 w-12 flex-none items-center justify-center rounded-[14px] bg-[#f2994a]">
                <span className="font-['Inter'] text-[20px] font-[700] leading-[20px] text-[#ffffff]">
                  B
                </span>
              </div>
              <div className="flex grow shrink-0 basis-0 flex-col items-start">
                <span className="font-['Inter'] text-[19px] font-[600] leading-[24px] text-[#ffffff]">
                  Daily Brief
                </span>
                <span className="font-['Inter'] text-[15px] font-[500] leading-[20px] text-[#ffffff99]">
                  P · M · G
                </span>
              </div>
              <div className="flex h-11 w-11 flex-none items-center justify-center bg-[#ffffff] rounded-full">
                <span className="font-['Inter'] text-[26px] font-[500] leading-[26px] text-[#1b2230]">
                  +
                </span>
              </div>
            </div>
            <div className="flex w-full items-center gap-3 rounded-[22px] bg-[#ffffff12] px-3 py-3">
              <div className="flex h-12 w-12 flex-none items-center justify-center rounded-[14px] bg-[#3fb37f]">
                <span className="font-['Inter'] text-[20px] font-[700] leading-[20px] text-[#ffffff]">
                  T
                </span>
              </div>
              <div className="flex grow shrink-0 basis-0 flex-col items-start">
                <span className="font-['Inter'] text-[19px] font-[600] leading-[24px] text-[#ffffff]">
                  Google Tasks
                </span>
                <span className="font-['Inter'] text-[15px] font-[500] leading-[20px] text-[#ffffff99]">
                  P · M · G
                </span>
              </div>
              <div className="flex h-11 w-11 flex-none items-center justify-center bg-[#ffffff] rounded-full">
                <span className="font-['Inter'] text-[26px] font-[500] leading-[26px] text-[#1b2230]">
                  +
                </span>
              </div>
            </div>
            <div className="flex w-full items-center gap-3 rounded-[22px] bg-[#ffffff12] px-3 py-3">
              <div className="flex h-12 w-12 flex-none items-center justify-center rounded-[14px] bg-[#7c6cf2]">
                <span className="font-['Inter'] text-[20px] font-[700] leading-[20px] text-[#ffffff]">
                  A
                </span>
              </div>
              <div className="flex grow shrink-0 basis-0 flex-col items-start">
                <span className="font-['Inter'] text-[19px] font-[600] leading-[24px] text-[#ffffff]">
                  Révisions Anki
                </span>
                <span className="font-['Inter'] text-[15px] font-[500] leading-[20px] text-[#ffffff99]">
                  P · M
                </span>
              </div>
              <div className="flex h-11 w-11 flex-none items-center justify-center bg-[#ffffff] rounded-full">
                <span className="font-['Inter'] text-[26px] font-[500] leading-[26px] text-[#1b2230]">
                  +
                </span>
              </div>
            </div>
            <div className="flex w-full items-center gap-3 rounded-[22px] bg-[#ffffff12] px-3 py-3">
              <div className="flex h-12 w-12 flex-none items-center justify-center rounded-[14px] bg-[#fa4b6a]">
                <span className="font-['Inter'] text-[20px] font-[700] leading-[20px] text-[#ffffff]">
                  ♪
                </span>
              </div>
              <div className="flex grow shrink-0 basis-0 flex-col items-start">
                <span className="font-['Inter'] text-[19px] font-[600] leading-[24px] text-[#ffffff]">
                  Musique · AirPlay
                </span>
                <span className="font-['Inter'] text-[15px] font-[500] leading-[20px] text-[#ffffff99]">
                  P · M · G
                </span>
              </div>
              <div className="flex h-11 w-11 flex-none items-center justify-center bg-[#ffffff] rounded-full">
                <span className="font-['Inter'] text-[26px] font-[500] leading-[26px] text-[#1b2230]">
                  +
                </span>
              </div>
            </div>
            <div className="flex w-full items-center gap-3 rounded-[22px] bg-[#ffffff12] px-3 py-3">
              <div className="flex h-12 w-12 flex-none items-center justify-center rounded-[14px] bg-[#c8102e]">
                <span className="font-['Inter'] text-[18px] font-[700] leading-[18px] text-[#ffffff]">
                  ES
                </span>
              </div>
              <div className="flex grow shrink-0 basis-0 flex-col items-start">
                <span className="font-['Inter'] text-[19px] font-[600] leading-[24px] text-[#ffffff]">
                  Español · JT et articles
                </span>
                <span className="font-['Inter'] text-[15px] font-[500] leading-[20px] text-[#ffffff99]">
                  M · G
                </span>
              </div>
              <div className="flex h-11 w-11 flex-none items-center justify-center bg-[#ffffff] rounded-full">
                <span className="font-['Inter'] text-[26px] font-[500] leading-[26px] text-[#1b2230]">
                  +
                </span>
              </div>
            </div>
            <div className="flex w-full items-center gap-3 rounded-[22px] bg-[#ffffff12] px-3 py-3">
              <div className="flex h-12 w-12 flex-none items-center justify-center rounded-[14px] bg-[#5a6170]">
                <span className="font-['Inter'] text-[20px] font-[700] leading-[20px] text-[#ffffff]">
                  R
                </span>
              </div>
              <div className="flex grow shrink-0 basis-0 flex-col items-start">
                <span className="font-['Inter'] text-[19px] font-[600] leading-[24px] text-[#ffffff]">
                  Routines
                </span>
                <span className="font-['Inter'] text-[15px] font-[500] leading-[20px] text-[#ffffff99]">
                  P · M
                </span>
              </div>
              <div className="flex h-11 w-11 flex-none items-center justify-center bg-[#ffffff] rounded-full">
                <span className="font-['Inter'] text-[26px] font-[500] leading-[26px] text-[#1b2230]">
                  +
                </span>
              </div>
            </div>
            <div className="flex w-full items-center gap-3 rounded-[22px] bg-[#ffffff12] px-3 py-3">
              <div className="flex h-12 w-12 flex-none items-center justify-center rounded-[14px] bg-[#e0a800]">
                <span className="font-['Inter'] text-[20px] font-[700] leading-[20px] text-[#ffffff]">
                  ⏻
                </span>
              </div>
              <div className="flex grow shrink-0 basis-0 flex-col items-start">
                <span className="font-['Inter'] text-[19px] font-[600] leading-[24px] text-[#ffffff]">
                  Prise connectée
                </span>
                <span className="font-['Inter'] text-[15px] font-[500] leading-[20px] text-[#ffffff99]">
                  P
                </span>
              </div>
              <div className="flex h-11 w-11 flex-none items-center justify-center bg-[#ffffff] rounded-full">
                <span className="font-['Inter'] text-[26px] font-[500] leading-[26px] text-[#1b2230]">
                  +
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default VerreModifierLaccueil;

