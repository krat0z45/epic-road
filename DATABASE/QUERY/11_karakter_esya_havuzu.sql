/* =============================================================================
 * 11_karakter_esya_havuzu.sql — karakter olusturma: esya havuzu onarimi
 *                               + _AddNewChar donus kodlarinin tamami
 *
 * BELIRTI (2026-12-14): YENI hesap (JID 8) hicbir karakter olusturamiyor;
 * her isim/stil 500 create_failed, gunlukte "karakter hatasi: char_not_created".
 * Aslinda HESABA OZGU DEGIL: o andan itibaren HER hesap ayni sekilde patliyordu.
 *
 * TESHIS (geri alinan islem icinde, _AddNewChar dogrudan cagrildi):
 *   _AddNewChar = -8  -> gogus parcasinda _FN_ADD_INITIAL_EQUIP basarisiz.
 *   _FN_ADD_INITIAL_EQUIP -> _STRG_ALLOC_ITEM_NoTX havuzdan
 *       "SELECT TOP 1 ItemID FROM _ItemPool WHERE InUse = 0"   (ORDER BY yok)
 *   ile hep ayni ilk serbest kaydi aliyor: ItemID 48. Ama 48 SERBEST DEGIL:
 *   'test' (CharID 5) karakterinin silah yuvasinda (_Inventory Slot 6) duruyor.
 *   _FN_ADD_INITIAL_EQUIP bunu yakalayip -181818 donuyor -> _AddNewChar -8 ->
 *   WebCreateCharacter -8'i tanimiyordu -> 'char_not_created'.
 *   Yani havuz tutarsiz: _ItemPool.InUse = 0 olan ama bir envanterde duran
 *   esya. (_Items.Serial64 = 0 da; _STRG_FREE_ITEM_NoTX izi.)
 *
 * TEHLIKE: tutarsiz kayit havuzda kaldikca, onu alan HERHANGI bir tahsis
 *   (_STRG_ALLOC_ITEM_NoTX ilk once _Items satirini sifirliyor) baska bir
 *   karakterin esyasini ezebilir. Karakter olusturmada kontrol vardi; diger
 *   yollarda (kalicilik.js vsroYaz) yok.
 *
 * COZUM:
 *   1) dbo.WebRepairItemPool: envanter/depo/lonca deposu/avatar/pet/bagli
 *      depoda duran ama havuzda InUse = 0 gorunen her esyayi InUse = 1 yapar
 *      ve Serial64 = 0 kalmissa vSRO'nun kendi _GetLatestItemSerial'i ile
 *      yeni seri verir. Idempotent; tutarsizlik yoksa hicbir sey yazmaz.
 *   2) WebCreateCharacter: _AddNewChar'dan ONCE onarimi kosar (havuz yeniden
 *      bozulsa bile olusturma kendini iyilestirir) ve _AddNewChar'in BUTUN
 *      negatif donus kodlarini acik bir hata koduna cevirir (eskiden yalniz
 *      -2 ve -4 okunuyor, gerisi 'char_not_created' oluyordu).
 *   3) Bu dosyanin sonunda onarim BIR KEZ kosulur.
 *
 * vSRO'nun kendi yordamlarina DOKUNULMAZ.
 * Ayni WebCreateCharacter tanimi 05_yordamlar.sql'de de guncellendi.
 * Tekrar kosmak zararsizdir.
 * ============================================================================= */

USE SRO_WEB_GAME;
GO

IF OBJECT_ID('dbo.WebRepairItemPool') IS NOT NULL DROP PROCEDURE dbo.WebRepairItemPool;
GO
CREATE PROCEDURE dbo.WebRepairItemPool
  @Repaired int = 0 OUTPUT
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @fix TABLE (ItemID bigint PRIMARY KEY);

  /* Yalnizca SERBEST gorunen havuz kayitlari taranir (normalde bir avuc). */
  INSERT INTO @fix (ItemID)
  SELECT p.ItemID
  FROM SRO_VT_SHARD.dbo._ItemPool p
  WHERE p.InUse = 0 AND (
       EXISTS (SELECT 1 FROM SRO_VT_SHARD.dbo._Inventory                 x WHERE x.ItemID = p.ItemID)
    OR EXISTS (SELECT 1 FROM SRO_VT_SHARD.dbo._InventoryForAvatar        x WHERE x.ItemID = p.ItemID)
    OR EXISTS (SELECT 1 FROM SRO_VT_SHARD.dbo._Chest                     x WHERE x.ItemID = p.ItemID)
    OR EXISTS (SELECT 1 FROM SRO_VT_SHARD.dbo._GuildChest                x WHERE x.ItemID = p.ItemID)
    OR EXISTS (SELECT 1 FROM SRO_VT_SHARD.dbo._InvCOS                    x WHERE x.ItemID = p.ItemID)
    OR EXISTS (SELECT 1 FROM SRO_VT_SHARD.dbo._InventoryForLinkedStorage x WHERE x.ItemID = p.ItemID));

  SET @Repaired = (SELECT COUNT(*) FROM @fix);
  IF @Repaired = 0 RETURN 0;

  UPDATE p SET InUse = 1
  FROM SRO_VT_SHARD.dbo._ItemPool p
  JOIN @fix f ON f.ItemID = p.ItemID;

  /* _STRG_FREE_ITEM_NoTX Serial64'u 0 yapmisti; kullanimdaki esyaya vSRO'nun
     kendi seri sayacindan yeni seri ver (_STRG_ALLOC_ITEM_NoTX'in yaptigi gibi). */
  DECLARE @id bigint, @sn bigint;
  DECLARE c CURSOR LOCAL FAST_FORWARD FOR
    SELECT f.ItemID FROM @fix f
    JOIN SRO_VT_SHARD.dbo._Items i ON i.ID64 = f.ItemID
    WHERE i.Serial64 = 0;
  OPEN c;
  FETCH NEXT FROM c INTO @id;
  WHILE @@FETCH_STATUS = 0
  BEGIN
    SET @sn = 0;
    EXEC SRO_VT_SHARD.dbo._GetLatestItemSerial @sn OUTPUT;
    UPDATE SRO_VT_SHARD.dbo._Items SET Serial64 = @sn WHERE ID64 = @id;
    FETCH NEXT FROM c INTO @id;
  END
  CLOSE c; DEALLOCATE c;

  RETURN @Repaired;
END
GO

IF OBJECT_ID('dbo.WebCreateCharacter') IS NOT NULL DROP PROCEDURE dbo.WebCreateCharacter;
GO
CREATE PROCEDURE dbo.WebCreateCharacter
  @JID        int,
  @RefCharID  int,
  @CharName   varchar(64),
  @RegionID   int,
  @PosX       real,
  @PosY       real,
  @PosZ       real,
  @RefMail    int,   @RefPants int, @RefBoots int,
  @RefWeapon  int,   @RefShield int,
  /* vSRO'nun _AddNewChar'inda kafa/omuz/eldiven YOK (Windows istemcisi de
     bu 3 parcayi vermez). referans oyun ise 8 parca veriyor - olcum:
     head/shoulder/chest/pants/gloves/boots/weapon/shield. Farki burada
     kapatiyoruz; asagida vSRO'nun KENDI _FN_ADD_INITIAL_EQUIP yordamiyla. */
  @RefHead     int = 0,
  @RefShoulder int = 0,
  @RefGloves   int = 0
AS
BEGIN
  SET NOCOUNT ON;
  IF EXISTS (SELECT 1 FROM SRO_VT_SHARD.dbo._Char WHERE CharName16 = @CharName AND Deleted = 0)
  BEGIN RAISERROR('name_taken', 16, 1); RETURN; END;

  /* _User.UserJID icin _AccountJID satiri sart (FK__User__AccountJID).
     Eski hesaplarda eksik olabilir - tamamla. */
  IF NOT EXISTS (SELECT 1 FROM SRO_VT_SHARD.dbo._AccountJID WHERE JID = @JID)
    INSERT INTO SRO_VT_SHARD.dbo._AccountJID (AccountID, JID, Gold)
    SELECT StrUserID, JID, 0 FROM SRO_VT_ACCOUNT.dbo.TB_User WHERE JID = @JID;

  /* ESYA HAVUZU ONARIMI (11_karakter_esya_havuzu.sql). _AddNewChar'in
     _STRG_ALLOC_ITEM_NoTX'i havuzdaki ILK serbest kaydi aliyor; o kayit
     aslinda bir envanterde duruyorsa butun olusturmalar -8 ile patlar. */
  DECLARE @onarilan int = 0;
  EXEC dbo.WebRepairItemPool @Repaired = @onarilan OUTPUT;

  /* vSRO'nun kendi yordami cagrilir - kopyalanmaz.
     NOT: bu shard'daki _AddNewChar satir 369'da _User bagini kuramiyor
     ("Cannot insert the value NULL into column CharID"). Yordama DOKUNMUYORUZ;
     asagida bagi biz tamamliyoruz. Boylece sahipsiz karakter kalmaz.
     DONUS KODU: basarida yeni CharID (>0), hatada negatif - tamami asagida. */
  DECLARE @sonuc int = 0;   /* @rc asagida _FN_ADD_INITIAL_EQUIP icin zaten var */
  BEGIN TRY
    EXEC @sonuc = SRO_VT_SHARD.dbo._AddNewChar
         @UserJID = @JID, @RefCharID = @RefCharID, @CharName = @CharName,
         @CharScale = 0, @StartRegionID = @RegionID,
         @StartPos_X = @PosX, @StartPos_Y = @PosY, @StartPos_Z = @PosZ,
         @DefaultTeleport = 0,
         @RefMailID = @RefMail, @RefPantsID = @RefPants, @RefBootsID = @RefBoots,
         @RefWeaponID = @RefWeapon, @RefShield = @RefShield,
         @DurMail = 100, @DurPants = 100, @DurBoots = 100,
         @DurWeapon = 100, @DurShield = 100, @DefaultArrow = 0;
  END TRY
  BEGIN CATCH
    /* _AddNewChar kendi islemini (transaction) acik birakiyor; kapatmazsak
       "mismatching number of BEGIN and COMMIT" hatasi cikar.
         XACT_STATE() = -1 -> islem bozuk, geri al
         XACT_STATE() =  1 -> islem saglam, karakter satiri olustu, onayla */
    DECLARE @xs int = XACT_STATE();
    IF @xs = -1 AND @@TRANCOUNT > 0 ROLLBACK;
    ELSE IF @xs = 1 AND @@TRANCOUNT > 0 COMMIT;
    /* _User bagi disindaki gercek hatalari yukari tasi */
    IF ERROR_NUMBER() <> 515 THROW;
  END CATCH

  /* _AddNewChar'in BUTUN hata kodlari (canli tanimdan okundu). Metin
     '<kod> (_AddNewChar=<n>: <ayrinti>)'; sunucu <kod>'u istemciye iletir.
     -2/-4 istemcinin api.char_limit / api.name_taken anahtarlari. */
  IF @sonuc < 0
  BEGIN
    DECLARE @kod varchar(40), @ayrinti varchar(120);
    SELECT @kod = k, @ayrinti = a FROM (VALUES
      (-2,  'char_limit',            'hesapta 4 karakter var'),
      (-3,  'char_bad_scale',        'CharScale > 68'),
      (-4,  'name_taken',            'isim alinmis (_CharNameList)'),
      (-5,  'char_insert_failed',    '_Char INSERT basarisiz'),
      (-7,  'char_inventory_failed', '_Inventory yuvalari acilamadi'),
      (-8,  'char_equip_failed',     'gogus/eldiven/kafa/omuz/taki esyasi eklenemedi'),
      (-9,  'char_equip_failed',     'pantolon eklenemedi'),
      (-10, 'char_equip_failed',     'bot eklenemedi'),
      (-11, 'char_equip_failed',     'silah eklenemedi'),
      (-12, 'char_equip_failed',     'kalkan eklenemedi'),
      (-13, 'char_equip_failed',     'ok/civata eklenemedi'),
      (-14, 'char_inventory_failed', '_InventoryForAvatar acilamadi'),
      (-15, 'char_skill_failed',     '_CharSkillMastery yazilamadi'),
      (-16, 'char_skill_failed',     '_CharSkill yazilamadi'),
      (-17, 'char_quest_failed',     '_CharQuest yazilamadi'),
      (-18, 'char_insert_failed',    '_StaticAvatar yazilamadi'),
      (-19, 'char_insert_failed',    '_CharTrijob yazilamadi')
    ) t(n, k, a) WHERE n = @sonuc;
    IF @kod IS NULL SELECT @kod = 'char_create_failed', @ayrinti = 'bilinmeyen kod';
    RAISERROR('%s (_AddNewChar=%d: %s; havuz onarimi=%d)', 16, 1, @kod, @sonuc, @ayrinti, @onarilan);
    RETURN;
  END;

  DECLARE @CharID int;
  SELECT TOP 1 @CharID = CharID FROM SRO_VT_SHARD.dbo._Char
  WHERE CharName16 = @CharName AND Deleted = 0 ORDER BY CharID DESC;

  IF @CharID IS NULL
  BEGIN
    RAISERROR('char_not_created (_AddNewChar=%d: kod basari dedi ama _Char satiri yok)', 16, 1, @sonuc);
    RETURN;
  END;

  IF NOT EXISTS (SELECT 1 FROM SRO_VT_SHARD.dbo._User WHERE CharID = @CharID)
    INSERT INTO SRO_VT_SHARD.dbo._User (UserJID, CharID) VALUES (@JID, @CharID);

  /* Eksik 3 zirh parcasi. vSRO kusam yuvasi: 0 head, 2 shoulder, 3 gloves.
     _FN_ADD_INITIAL_EQUIP vSRO'nun kendi yordami: yuva dolu mu bakar,
     _STRG_ALLOC_ITEM_NoTX ile Serial64 uretir, _Items + _Inventory yazar.
     Dayaniklilik 100 - _AddNewChar diger parcalara da 100 veriyor. */
  DECLARE @rc int;
  IF @RefHead     > 0 EXEC @rc = SRO_VT_SHARD.dbo._FN_ADD_INITIAL_EQUIP @CharID, 0, @RefHead,     100;
  IF @RefShoulder > 0 EXEC @rc = SRO_VT_SHARD.dbo._FN_ADD_INITIAL_EQUIP @CharID, 2, @RefShoulder, 100;
  IF @RefGloves   > 0 EXEC @rc = SRO_VT_SHARD.dbo._FN_ADD_INITIAL_EQUIP @CharID, 3, @RefGloves,   100;

  SELECT @CharID AS CharID;
END
GO

/* Tek seferlik onarim (idempotent). */
DECLARE @n int = 0;
EXEC dbo.WebRepairItemPool @Repaired = @n OUTPUT;
SELECT @n AS havuz_onarilan_esya;
GO
