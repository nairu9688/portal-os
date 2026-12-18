"use client";

function BibliothequeDeWidgets() {
  return (
    <div className="flex h-full w-full flex-col items-start gap-10 bg-[#1b2230] px-12 py-12 font-['Inter']">
      <div className="flex w-full flex-col items-start gap-3">
        <span className="font-['Inter'] text-[44px] font-[700] leading-[50px] text-[#ffffff]">
          Bibliothèque de widgets
        </span>
        <span className="font-['Inter'] text-[20px] font-[400] leading-[28px] text-[#ffffffb3]">
          Chaque widget existe en plusieurs tailles sur une grille de 4 colonnes
          et 2 rangées. Petit occupe 1 case, Moyen 2 cases en largeur, Grand 2 ×
          2. Les thèmes Verre et Aube ne changent que la matière des panneaux.
        </span>
        <div className="flex items-center gap-3 pt-2">
          <span className="font-['Inter'] text-[17px] font-[600] leading-[22px] text-[#ffffff] rounded-full bg-white/10 px-4 py-2">
            Petit · 289 × 290
          </span>
          <span className="font-['Inter'] text-[17px] font-[600] leading-[22px] text-[#ffffff] rounded-full bg-white/10 px-4 py-2">
            Moyen · 598 × 290
          </span>
          <span className="font-['Inter'] text-[17px] font-[600] leading-[22px] text-[#ffffff] rounded-full bg-white/10 px-4 py-2">
            Grand · 598 × 600
          </span>
        </div>
      </div>
      <div className="flex w-full items-start gap-6">
        <div className="flex w-[200px] flex-none flex-col items-start gap-1 pt-2">
          <span className="font-['Inter'] text-[24px] font-[700] leading-[30px] text-[#ffffff]">
            Daily Brief
          </span>
          <span className="font-['Inter'] text-[17px] font-[500] leading-[22px] text-[#ffffff99]">
            Infos · P M G
          </span>
        </div>
        <div className="flex h-[290px] w-[289px] flex-none flex-col items-start justify-between rounded-[40px] border border-solid border-[#ffffff40] bg-[#ffffff1a] px-6 py-6">
          <span className="font-['Inter'] text-[19px] font-[600] leading-[24px] text-[#ffffffbf]">
            Daily Brief
          </span>
          <span className="font-['Inter'] text-[24px] font-[700] leading-[30px] text-[#ffffff]">
            Budget 2027 : ce que change le texte voté au Sénat
          </span>
          <span className="font-['Inter'] text-[17px] font-[500] leading-[22px] text-[#ffffff99]">
            6 infos · 6:00
          </span>
        </div>
        <div className="flex h-[290px] w-[598px] flex-none flex-col items-start gap-3 rounded-[40px] border border-solid border-[#ffffff40] bg-[#ffffff1a] px-6 py-6">
          <div className="flex w-full items-center justify-between">
            <span className="font-['Inter'] text-[19px] font-[600] leading-[24px] text-[#ffffffbf]">
              Daily Brief
            </span>
            <span className="font-['Inter'] text-[15px] font-[700] leading-[20px] text-[#1b2230] rounded-full bg-white px-3 py-1">
              FR
            </span>
          </div>
          <span className="font-['Inter'] text-[21px] font-[600] leading-[28px] text-[#ffffff]">
            Budget 2027 : ce que change le texte voté au Sénat
          </span>
          <span className="font-['Inter'] text-[21px] font-[600] leading-[28px] text-[#ffffff]">
            IA : l&#39;Europe précise les règles des grands modèles
          </span>
          <span className="font-['Inter'] text-[21px] font-[600] leading-[28px] text-[#ffffffcc]">
            Banques centrales : la prudence avant tout
          </span>
        </div>
        <div className="flex h-[600px] w-[598px] flex-none flex-col items-start gap-4 rounded-[40px] border border-solid border-[#ffffff40] bg-[#ffffff1a] px-6 py-6">
          <span className="font-['Inter'] text-[19px] font-[600] leading-[24px] text-[#ffffffbf]">
            Daily Brief · édition de 6 h
          </span>
          <div className="flex h-[200px] w-full flex-none items-start rounded-[26px] bg-[#3a4560]" />
          <span className="font-['Inter'] text-[30px] font-[700] leading-[36px] text-[#ffffff]">
            Budget 2027 : ce que change le texte voté au Sénat
          </span>
          <span className="font-['Inter'] text-[20px] font-[400] leading-[28px] text-[#ffffffcc]">
            Les points utiles pour ta copie d&#39;éco, en quatre minutes, puis
            trois notions à retenir.
          </span>
          <span className="font-['Inter'] text-[20px] font-[600] leading-[26px] text-[#ffffff]">
            EN · Central banks weigh their next move
          </span>
          <span className="font-['Inter'] text-[20px] font-[600] leading-[26px] text-[#ffffff]">
            ES · México acelera la inversión solar
          </span>
        </div>
      </div>
      <div className="flex w-full items-start gap-6">
        <div className="flex w-[200px] flex-none flex-col items-start gap-1 pt-2">
          <span className="font-['Inter'] text-[24px] font-[700] leading-[30px] text-[#ffffff]">
            Google Tasks
          </span>
          <span className="font-['Inter'] text-[17px] font-[500] leading-[22px] text-[#ffffff99]">
            Prépa · P M
          </span>
        </div>
        <div className="flex h-[290px] w-[289px] flex-none flex-col items-start justify-between rounded-[40px] border border-solid border-[#ffffff40] bg-[#ffffff1a] px-6 py-6">
          <span className="font-['Inter'] text-[19px] font-[600] leading-[24px] text-[#ffffffbf]">
            Tâches
          </span>
          <span className="font-['Inter'] text-[72px] font-[600] leading-[72px] text-[#ffffff]">
            3
          </span>
          <span className="font-['Inter'] text-[19px] font-[500] leading-[24px] text-[#ffffff]">
            Relire les intégrales
          </span>
        </div>
        <div className="flex h-[290px] w-[598px] flex-none flex-col items-start gap-4 rounded-[40px] border border-solid border-[#ffffff40] bg-[#ffffff1a] px-6 py-6">
          <span className="font-['Inter'] text-[19px] font-[600] leading-[24px] text-[#ffffffbf]">
            Google Tasks
          </span>
          <div className="flex items-center gap-4">
            <div className="flex h-7 w-7 flex-none items-start border-2 border-solid border-[#ffffffb3] rounded-full" />
            <span className="font-['Inter'] text-[22px] font-[600] leading-[28px] text-[#ffffff]">
              Relire les intégrales
            </span>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex h-7 w-7 flex-none items-start border-2 border-solid border-[#ffffffb3] rounded-full" />
            <span className="font-['Inter'] text-[22px] font-[600] leading-[28px] text-[#ffffff]">
              Fiche éco chap. 4
            </span>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex h-7 w-7 flex-none items-start bg-[#4c8dff] rounded-full" />
            <span className="font-['Inter'] text-[22px] font-[600] leading-[28px] text-[#ffffff73] line-through">
              Envoyer la facture
            </span>
          </div>
        </div>
        <div className="flex h-[290px] w-[289px] flex-none flex-col items-start justify-between rounded-[40px] border border-solid border-[#ffffff40] bg-[#7c6cf299] px-6 py-6">
          <span className="font-['Inter'] text-[19px] font-[600] leading-[24px] text-[#ffffff]">
            Révisions Anki
          </span>
          <div className="flex flex-col items-start">
            <span className="font-['Inter'] text-[72px] font-[600] leading-[72px] text-[#ffffff]">
              42
            </span>
            <span className="font-['Inter'] text-[19px] font-[500] leading-[24px] text-[#ffffffd9]">
              cartes · série 19 j
            </span>
          </div>
        </div>
      </div>
      <div className="flex w-full items-start gap-6">
        <div className="flex w-[200px] flex-none flex-col items-start gap-1 pt-2">
          <span className="font-['Inter'] text-[24px] font-[700] leading-[30px] text-[#ffffff]">
            Musique, Español
          </span>
          <span className="font-['Inter'] text-[17px] font-[500] leading-[22px] text-[#ffffff99]">
            Médias · P M
          </span>
        </div>
        <div className="flex h-[290px] w-[289px] flex-none flex-col items-start justify-between rounded-[40px] border border-solid border-[#ffffff40] bg-[#ffffff1a] px-6 py-6">
          <img
            className="h-[110px] w-[110px] flex-none rounded-[22px] object-cover"
            src="https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=300"
          />
          <div className="flex flex-col items-start">
            <span className="font-['Inter'] text-[21px] font-[700] leading-[26px] text-[#ffffff]">
              Nocturne en sol
            </span>
            <span className="font-['Inter'] text-[17px] font-[500] leading-[22px] text-[#ffffffa6]">
              AirPlay · iPhone
            </span>
          </div>
        </div>
        <div className="flex h-[290px] w-[598px] flex-none gap-5 rounded-[40px] border border-solid border-[#ffffff40] bg-[#ffffff1a] px-6 py-6 items-stretch">
          <div className="flex w-[230px] flex-none flex-col items-start justify-between self-stretch rounded-[26px] bg-[#c8102e] px-5 py-5">
            <span className="font-['Inter'] text-[19px] font-[700] leading-[24px] text-[#ffffff]">
              TVE · en directo
            </span>
            <span className="font-['Inter'] text-[32px] font-[700] leading-[36px] text-[#ffffff]">
              Telediario
            </span>
          </div>
          <div className="flex grow shrink-0 basis-0 flex-col items-start gap-3 self-stretch">
            <span className="font-['Inter'] text-[19px] font-[600] leading-[24px] text-[#ffffffbf]">
              Español
            </span>
            <span className="font-['Inter'] text-[21px] font-[600] leading-[28px] text-[#ffffff]">
              México acelera la inversión solar
            </span>
            <span className="font-['Inter'] text-[21px] font-[600] leading-[28px] text-[#ffffff]">
              Palabra del día : « madrugar »
            </span>
          </div>
        </div>
        <div className="flex h-[290px] w-[289px] flex-none flex-col items-start justify-between rounded-[40px] border border-solid border-[#ffffff40] bg-[#ffffff1a] px-6 py-6">
          <span className="font-['Inter'] text-[19px] font-[600] leading-[24px] text-[#ffffffbf]">
            Routines
          </span>
          <div className="flex flex-col items-start gap-2">
            <span className="font-['Inter'] text-[22px] font-[600] leading-[28px] text-[#ffffff]">
              7:30 Telediario
            </span>
            <span className="font-['Inter'] text-[22px] font-[600] leading-[28px] text-[#ffffff]">
              8:10 Podcast
            </span>
            <span className="font-['Inter'] text-[22px] font-[600] leading-[28px] text-[#ffffff99]">
              22:30 Mode nuit
            </span>
          </div>
        </div>
      </div>
      <div className="flex w-full items-start gap-6">
        <div className="flex w-[200px] flex-none flex-col items-start gap-1 pt-2">
          <span className="font-['Inter'] text-[24px] font-[700] leading-[30px] text-[#ffffff]">
            Agenda, Assistant
          </span>
          <span className="font-['Inter'] text-[17px] font-[500] leading-[22px] text-[#ffffff99]">
            Version Grand
          </span>
        </div>
        <div className="flex h-[600px] w-[598px] flex-none flex-col gap-4 rounded-[40px] border border-solid border-[#ffffff40] bg-[#ffffff1a] px-7 py-7 items-stretch">
          <span className="w-full font-['Inter'] text-[19px] font-[600] leading-[24px] text-[#ffffffbf]">
            Planning Plus · vendredi
          </span>
          <div className="flex w-full flex-col items-start gap-1 border-l-4 border-solid border-[#7dd3fc] pl-4">
            <span className="font-['Inter'] text-[18px] font-[600] leading-[23px] text-[#ffffffa6]">
              8:00 – 10:00
            </span>
            <span className="font-['Inter'] text-[24px] font-[700] leading-[30px] text-[#ffffff]">
              Histoire-géo
            </span>
          </div>
          <div className="flex w-full flex-col items-start gap-1 border-l-4 border-solid border-[#c4b5fd] pl-4">
            <span className="font-['Inter'] text-[18px] font-[600] leading-[23px] text-[#ffffffa6]">
              10:30 – 11:30
            </span>
            <span className="font-['Inter'] text-[24px] font-[700] leading-[30px] text-[#ffffff]">
              Oral d&#39;anglais
            </span>
          </div>
          <div className="flex w-full flex-col items-start gap-1 rounded-[20px] border-l-4 border-solid border-[#4c8dff] bg-[#4c8dff40] pl-4 py-3">
            <span className="font-['Inter'] text-[18px] font-[600] leading-[23px] text-[#ffffff]">
              14:00 – 18:00 · salle B12
            </span>
            <span className="font-['Inter'] text-[24px] font-[700] leading-[30px] text-[#ffffff]">
              DS de maths
            </span>
          </div>
          <div className="flex w-full flex-col items-start gap-1 border-l-4 border-solid border-[#f0a23b] pl-4">
            <span className="font-['Inter'] text-[18px] font-[600] leading-[23px] text-[#ffffffa6]">
              18:30 – 19:30
            </span>
            <span className="font-['Inter'] text-[24px] font-[700] leading-[30px] text-[#ffffff]">
              Khôlle d&#39;anglais
            </span>
          </div>
        </div>
        <div className="flex h-[600px] w-[598px] flex-none flex-col gap-4 rounded-[40px] border border-solid border-[#ffffff40] bg-[#ffffff1a] px-7 py-7 items-stretch">
          <div className="flex w-full items-center justify-between">
            <span className="font-['Inter'] text-[19px] font-[600] leading-[24px] text-[#ffffffbf]">
              Assistant
            </span>
            <div className="flex items-center gap-1 bg-[#00000040] px-1 py-1 rounded-full">
              <span className="font-['Inter'] text-[17px] font-[700] leading-[22px] text-[#1b2230] rounded-full bg-white px-4 py-1.5">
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
          <span className="font-['Inter'] text-[19px] font-[500] leading-[24px] text-[#ffffff] self-end rounded-[22px] bg-[#4C8DFF] px-5 py-3">
            Dérivée de ln(x² + 1) ?
          </span>
          <div className="flex w-full flex-col items-start gap-3 rounded-[28px] bg-[#ffffffe6] px-5 py-5">
            <span className="font-['Inter'] text-[24px] font-[700] leading-[30px] text-[#141a3a]">
              Dérivée de ln(x² + 1)
            </span>
            <span className="font-['Inter'] text-[19px] font-[400] leading-[27px] text-[#2e3650]">
              On pose u = x² + 1, donc u′ = 2x, puis on applique (ln u)′ = u′ /
              u.
            </span>
            <span className="font-['Inter'] text-[22px] font-[600] leading-[28px] text-[#141a3a] rounded-[14px] bg-[#141A3A]/[0.08] px-4 py-2">
              f′(x) = 2x / (x² + 1)
            </span>
          </div>
          <div className="flex w-full items-center gap-3 border border-solid border-[#ffffff4d] bg-[#ffffff26] pl-6 pr-2 py-2 rounded-full mt-auto">
            <span className="font-['Inter'] text-[19px] font-[500] leading-[24px] text-[#ffffffbf] grow">
              Dis « Claude »…
            </span>
            <div className="flex h-14 w-14 flex-none items-center justify-center bg-[#ffffff] rounded-full">
              <span className="font-['Inter'] text-[20px] font-[700] leading-[20px] text-[#1b2230]">
                ●
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default BibliothequeDeWidgets;

