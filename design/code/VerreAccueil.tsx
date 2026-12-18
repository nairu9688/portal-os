"use client";

function VerreAccueil() {
  return (
    <div className="flex h-full w-full flex-col items-start overflow-hidden bg-[#1b2230] relative font-['Inter']">
      <img
        className="w-full flex-none absolute inset-0 h-full object-cover"
        src="../wallpapers/verre-graphite.jpg"
      />
      <div className="flex w-full flex-col gap-5 px-8 py-5 h-full items-stretch relative">
        <div className="flex w-full items-center justify-between px-2 flex-none">
          <span className="font-['Inter'] text-[20px] font-[600] leading-[26px] text-[#ffffff]">
            Vendredi 18 décembre
          </span>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1 border border-solid border-[#ffffff4d] bg-[#ffffff1f] px-1 py-1 rounded-full backdrop-blur-2xl">
              <span className="font-['Inter'] text-[17px] font-[600] leading-[22px] text-[#1b2230] rounded-full bg-white px-5 py-2">
                Verre
              </span>
              <span className="font-['Inter'] text-[17px] font-[500] leading-[22px] text-[#ffffffcc] px-5 py-2">
                Aube
              </span>
            </div>
            <div className="flex h-12 items-center border border-solid border-[#ffffff4d] bg-[#ffffff1f] px-5 rounded-full backdrop-blur-2xl">
              <span className="font-['Inter'] text-[17px] font-[600] leading-[22px] text-[#ffffff]">
                Modifier
              </span>
            </div>
          </div>
        </div>
        <div className="flex min-h-[0px] w-full grow shrink-0 basis-0 flex-col gap-5 items-stretch">
          <div className="flex min-h-[0px] w-full grow shrink-0 basis-0 gap-5 items-stretch">
            <div className="flex w-[598px] flex-none flex-col items-start justify-between rounded-[40px] border border-solid border-[#ffffff4d] bg-[#ffffff1f] px-8 py-6 shadow-[inset_0px_1px_1px_0px_#ffffff8c,0px_16px_48px_0px_#050a1e59] backdrop-blur-2xl">
              <span className="font-['Inter'] text-[136px] font-[600] leading-[124px] tracking-[-0.04411764705882353em] text-[#ffffff] tabular-nums">
                7:42
              </span>
              <div className="flex w-full items-end justify-between">
                <span className="font-['Inter'] text-[30px] font-[500] leading-[36px] text-[#ffffff]">
                  Bonjour Naïm
                </span>
                <span className="font-['Inter'] text-[20px] font-[500] leading-[26px] text-[#ffffffb3]">
                  42 cartes · série 19 j
                </span>
              </div>
            </div>
            <div className="flex w-[289px] flex-none flex-col items-start justify-between rounded-[40px] border border-solid border-[#ffffff4d] bg-[#1b2a5cd9] px-6 py-6 shadow-[inset_0px_1px_1px_0px_#ffffff73,0px_16px_48px_0px_#050a2866] backdrop-blur-2xl">
              <span className="font-['Inter'] text-[20px] font-[600] leading-[26px] text-[#ffffff]">
                DS de maths
              </span>
              <div className="flex flex-col items-start">
                <span className="font-['Inter'] text-[60px] font-[600] leading-[62px] tracking-[-0.03333333333333333em] text-[#ffffff] tabular-nums">
                  6 h 18
                </span>
                <span className="font-['Inter'] text-[19px] font-[500] leading-[24px] text-[#ffffffd9]">
                  à 14:00 · salle B12
                </span>
              </div>
            </div>
            <div className="flex w-[289px] flex-none flex-col items-start justify-between rounded-[40px] border border-solid border-[#ffffff4d] bg-[#ffffff1f] px-6 py-6 shadow-[inset_0px_1px_1px_0px_#ffffff8c,0px_16px_48px_0px_#050a1e59] backdrop-blur-2xl">
              <span className="font-['Inter'] text-[20px] font-[600] leading-[26px] text-[#ffffff]">
                Versailles
              </span>
              <span className="font-['Inter'] text-[76px] font-[300] leading-[76px] text-[#ffffff]">
                6°
              </span>
              <div className="flex flex-col items-start">
                <span className="font-['Inter'] text-[19px] font-[500] leading-[24px] text-[#ffffff]">
                  Éclaircies
                </span>
                <span className="font-['Inter'] text-[17px] font-[400] leading-[22px] text-[#ffffffb3]">
                  Max 11° · min 3°
                </span>
              </div>
            </div>
          </div>
          <div className="flex min-h-[0px] w-full grow shrink-0 basis-0 gap-5 items-stretch">
            <div className="flex w-[598px] flex-none flex-col gap-3 rounded-[40px] border border-solid border-[#ffffff4d] bg-[#ffffff1f] px-7 py-6 shadow-[inset_0px_1px_1px_0px_#ffffff8c,0px_16px_48px_0px_#050a1e59] items-stretch backdrop-blur-2xl">
              <span className="w-full font-['Inter'] text-[20px] font-[600] leading-[26px] text-[#ffffffbf]">
                Aujourd&#39;hui
              </span>
              <div className="flex w-full items-center gap-4">
                <span className="w-[72px] flex-none font-['Inter'] text-[20px] font-[600] leading-[26px] text-[#ffffffa6] tabular-nums">
                  8:00
                </span>
                <span className="font-['Inter'] text-[22px] font-[600] leading-[28px] text-[#ffffff]">
                  Histoire-géo
                </span>
              </div>
              <div className="flex w-full items-center gap-4">
                <span className="w-[72px] flex-none font-['Inter'] text-[20px] font-[600] leading-[26px] text-[#ffffffa6] tabular-nums">
                  10:30
                </span>
                <span className="font-['Inter'] text-[22px] font-[600] leading-[28px] text-[#ffffff]">
                  Oral d&#39;anglais
                </span>
              </div>
              <div className="flex w-full items-center gap-4 rounded-[20px] bg-[#1b2a5cd9] px-3 py-2 -mx-3">
                <span className="w-[72px] flex-none font-['Inter'] text-[20px] font-[700] leading-[26px] text-[#ffffff] tabular-nums">
                  14:00
                </span>
                <span className="font-['Inter'] text-[22px] font-[700] leading-[28px] text-[#ffffff]">
                  DS de maths · 4 h
                </span>
              </div>
              <div className="flex w-full items-center gap-4">
                <span className="w-[72px] flex-none font-['Inter'] text-[20px] font-[600] leading-[26px] text-[#ffffffa6] tabular-nums">
                  18:30
                </span>
                <span className="font-['Inter'] text-[22px] font-[600] leading-[28px] text-[#ffffff]">
                  Khôlle d&#39;anglais
                </span>
              </div>
            </div>
            <div className="flex w-[598px] flex-none flex-col gap-4 rounded-[40px] border border-solid border-[#ffffff4d] bg-[#ffffff1f] px-7 py-6 shadow-[inset_0px_1px_1px_0px_#ffffff8c,0px_16px_48px_0px_#050a1e59] items-stretch backdrop-blur-2xl">
              <div className="flex w-full items-center justify-between">
                <span className="font-['Inter'] text-[20px] font-[600] leading-[26px] text-[#ffffffbf]">
                  Assistant
                </span>
                <div className="flex items-center gap-1 bg-[#00000033] px-1 py-1 rounded-full">
                  <span className="font-['Inter'] text-[17px] font-[600] leading-[22px] text-[#1b2230] rounded-full bg-white px-4 py-1.5">
                    Claude
                  </span>
                  <span className="font-['Inter'] text-[17px] font-[500] leading-[22px] text-[#ffffffcc] px-4 py-1.5">
                    Gemini
                  </span>
                  <span className="font-['Inter'] text-[17px] font-[500] leading-[22px] text-[#ffffffcc] px-4 py-1.5">
                    Muse
                  </span>
                </div>
              </div>
              <span className="w-full font-['Inter'] text-[24px] font-[700] leading-[30px] text-[#ffffff]">
                Deux DS cette semaine
              </span>
              <span className="w-full font-['Inter'] text-[20px] font-[400] leading-[28px] text-[#ffffffe6]">
                Maths aujourd&#39;hui à 14:00, éco mardi à 8:00. Je te propose 3
                sessions d&#39;éco ce week-end.
              </span>
              <div className="flex w-full items-center gap-3 border border-solid border-[#ffffff4d] bg-[#ffffff26] pl-6 pr-2 py-2 rounded-full mt-auto">
                <span className="font-['Inter'] text-[19px] font-[500] leading-[24px] text-[#ffffffbf] grow">
                  Dis « Claude »…
                </span>
                <div className="flex h-14 w-14 flex-none items-center justify-center bg-[#ffffff] rounded-full">
                  <svg
                    className="font-['Inter'] text-[26px] font-[400] leading-[39px] text-[#1b2230]"
                    width="1em"
                    height="1em"
                    viewBox="0 0 24 24"
                  >
                    <path
                      d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Zm7 9a7 7 0 0 1-14 0m7 7v3"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="miter"
                      strokeOpacity="1"
                    />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="flex w-full items-center justify-center gap-4 flex-none">
          <div className="flex items-center gap-1 border border-solid border-[#ffffff59] bg-[#ffffff24] px-1.5 py-1.5 shadow-[inset_0px_1px_1px_0px_#ffffff99,0px_16px_48px_0px_#050a1e59] rounded-full backdrop-blur-2xl">
            <span className="font-['Inter'] text-[19px] font-[600] leading-[24px] text-[#1b2230] rounded-full bg-white px-7 py-3.5">
              Accueil
            </span>
            <span className="font-['Inter'] text-[19px] font-[500] leading-[24px] text-[#ffffff] px-6 py-3.5">
              Agenda
            </span>
            <span className="font-['Inter'] text-[19px] font-[500] leading-[24px] text-[#ffffff] px-6 py-3.5">
              Brief
            </span>
            <span className="font-['Inter'] text-[19px] font-[500] leading-[24px] text-[#ffffff] px-6 py-3.5">
              Médias
            </span>
            <span className="font-['Inter'] text-[19px] font-[500] leading-[24px] text-[#ffffff] px-6 py-3.5">
              Prépa
            </span>
          </div>
          <div className="flex items-center gap-4 border border-solid border-[#ffffff59] bg-[#ffffff24] pl-1.5 pr-5 py-1.5 shadow-[inset_0px_1px_1px_0px_#ffffff99,0px_16px_48px_0px_#050a1e59] rounded-full backdrop-blur-2xl">
            <img
              className="h-[52px] w-[52px] flex-none object-cover rounded-full"
              src="https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=200"
            />
            <div className="flex flex-col items-start">
              <span className="font-['Inter'] text-[18px] font-[600] leading-[22px] text-[#ffffff]">
                Nocturne en sol
              </span>
              <span className="font-['Inter'] text-[15px] font-[500] leading-[20px] text-[#ffffffb3]">
                AirPlay · iPhone
              </span>
            </div>
            <svg
              className="font-['Inter'] text-[26px] font-[400] leading-[39px] text-[#ffffff]"
              width="1em"
              height="1em"
              viewBox="0 0 24 24"
            >
              <path
                d="M7 5h3v14H7zm7 0h3v14h-3z"
                fill="currentColor"
                fillOpacity="1"
              />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}

export default VerreAccueil;

