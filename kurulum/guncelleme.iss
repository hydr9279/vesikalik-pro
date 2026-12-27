; Hayal Medya Vesikalık Pro — küçük güncelleme paketi (yalnızca program + arayüz)
; Kurulu programın üstüne VesikalikPro.exe ve ui klasörünü yazar; modeller ve kullanıcı verisi korunur.
#define Ad "Hayal Medya Vesikalık Pro"
#define Surum "2027.1"
#ifndef Varyant
  #define Varyant "NVIDIA"
#endif
[Setup]
; Tam kurulumla aynı AppId: kurulu klasörü otomatik bulur
AppId={{E30C420D-28A5-5941-9A47-CED7906DE1DC}
AppName={#Ad} güncellemesi
AppVersion={#Surum}
AppPublisher=HAYAL MEDYA — Haydar Altınsaban
DefaultDirName={autopf}\HayalMedya\VesikalikPro
UsePreviousAppDir=yes
DisableDirPage=no
; Tam kurulumun kaldırma kaydını bozmasın
Uninstallable=no
CreateUninstallRegKey=no
DisableProgramGroupPage=yes
DisableReadyPage=no
CloseApplications=yes
OutputDir=cikti
OutputBaseFilename=HayalMedya_VesikalikPro_{#Surum}_{#Varyant}_Guncelleme
SetupIconFile=..\ui\assets\app_icon.ico
Compression=lzma2/ultra64
SolidCompression=yes
ArchitecturesInstallIn64BitMode=x64compatible
WizardStyle=modern
[Languages]
Name: "turkish"; MessagesFile: "compiler:Languages\Turkish.isl"
[Files]
Source: "..\SURUM_NOTLARI.txt"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\dist\VesikalikPro\VesikalikPro.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\dist\VesikalikPro\_internal\ui\*"; DestDir: "{app}\_internal\ui"; Flags: recursesubdirs createallsubdirs ignoreversion
[Run]
Filename: "{app}\VesikalikPro.exe"; Description: "Programı başlat"; Flags: nowait postinstall skipifsilent
[Code]
function InitializeSetup(): Boolean;
begin
  Result := True;
end;
function NextButtonClick(CurPageID: Integer): Boolean;
begin
  Result := True;
  if CurPageID = wpSelectDir then
    if not FileExists(ExpandConstant('{app}\VesikalikPro.exe')) then
    begin
      MsgBox('Bu klasörde Hayal Medya Vesikalık Pro kurulu görünmüyor. Güncelleme, önce tam kurulumun yapıldığı klasöre uygulanmalıdır.', mbError, MB_OK);
      Result := False;
    end;
end;
