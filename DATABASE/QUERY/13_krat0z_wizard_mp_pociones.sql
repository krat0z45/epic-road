/* =============================================================================
 * 13_krat0z_wizard_mp_pociones.sql  (2026-12-14, pedido del usuario: pruebas)
 *
 * Personaje krat0z (CharID 4):
 *   - Bolsa 9  (vSRO slot 22): baston de wizard eu_tstaff08_gold +10
 *            (ITEM_EU_TSTAFF_08_C_RARE, 11460). Las habilidades de Wizard
 *            piden eu_tstaff; el eu_staff08_gold del script 12 es de Cleric.
 *   - Bolsa 10-11 (23-24): HP Recovery Potion (X-Large) hp_potion_05 x50 x2
 *   - Bolsa 12-13 (25-26): MP Recovery Potion (X-Large) mp_potion_05 x50 x2
 *   - Bolsa 14   (27):    Beginner scroll of movement speed_potion_01 x20
 *     (50 y 20 = pila maxima del juego para esos objetos).
 *   - Intellect 5000: maxMp = INT * hpMp.perStat * crecimiento (combat.js
 *     turetilmis). En nivel 80 son floor(5000 * 10 * 1,02^79) = 238.992 MP.
 *     MP actual = ese maximo.
 *   - Habilidades: ya estan TODAS al maximo que se puede guardar (script 12):
 *     237 de 244 grupos europeos. Los otros 7 no tienen sus niveles altos en
 *     _RefSkill, asi que el servidor no puede convertirlos ni guardarlos.
 *
 * EJECUTAR SOLO CON EL PERSONAJE DESCONECTADO: si esta en el juego, el
 * servidor sobrescribe la bolsa y los stats al guardar.
 * Mismo camino de reserva de items que el script 12. Repetirlo no duplica nada.
 * ============================================================================= */
SET XACT_ABORT ON;
SET NOCOUNT ON;
USE SRO_VT_SHARD;

DECLARE @CharID int = (SELECT CharID FROM dbo._Char WHERE CharName16 = N'krat0z');
IF @CharID IS NULL THROW 50000, 'No existe el personaje krat0z', 1;

BEGIN TRAN;

/* vSlot = 13 + indice de bolsa. data = durabilidad (equipo) o cantidad (pila). */
DECLARE @obj TABLE (vSlot tinyint, bSlot int, itemId varchar(40), refId int, data int, opt tinyint, equipo bit);
INSERT @obj VALUES
 (22,  9, 'eu_tstaff08_gold', 11460, 103, 10, 1),
 (23, 10, 'hp_potion_05',         8,  50,  0, 0),
 (24, 11, 'hp_potion_05',         8,  50,  0, 0),
 (25, 12, 'mp_potion_05',        15,  50,  0, 0),
 (26, 13, 'mp_potion_05',        15,  50,  0, 0),
 (27, 14, 'speed_potion_01',  24173,  20,  0, 0);

DECLARE @VAR_MAX bigint = 34359738367;
DECLARE @r int = 0;
EXEC SRO_WEB_GAME.dbo.WebRepairItemPool @Repaired = @r OUTPUT;   -- pool sano antes de reservar

DECLARE @vSlot tinyint, @bSlot int, @itemId varchar(40), @refId int, @data int, @opt tinyint, @equipo bit,
        @id64 bigint, @rc int, @sn bigint;
DECLARE c CURSOR LOCAL FAST_FORWARD FOR SELECT vSlot, bSlot, itemId, refId, data, opt, equipo FROM @obj;
OPEN c;
FETCH NEXT FROM c INTO @vSlot, @bSlot, @itemId, @refId, @data, @opt, @equipo;
WHILE @@FETCH_STATUS = 0
BEGIN
    SET @id64 = NULL;
    SELECT @id64 = ItemID FROM dbo._Inventory WITH (UPDLOCK, HOLDLOCK) WHERE CharID = @CharID AND Slot = @vSlot;
    IF @id64 IS NULL THROW 50001, 'Falta la fila de _Inventory para el hueco de bolsa', 1;
    IF @id64 <> 0 AND NOT EXISTS (SELECT 1 FROM dbo._Items WHERE ID64 = @id64 AND RefItemID = @refId)
        THROW 50003, 'El hueco de bolsa ya esta ocupado por otro objeto', 1;
    IF EXISTS (SELECT 1 FROM SRO_WEB_GAME.dbo.WebCharInventory WHERE CharID = @CharID AND Kap = 'bag' AND Slot = @bSlot)
        THROW 50004, 'El hueco de bolsa esta ocupado en WebCharInventory', 1;

    IF @id64 = 0
    BEGIN
        SET @sn = 0;
        EXEC @rc = dbo._STRG_ALLOC_ITEM_NoTX @sn OUTPUT;
        IF @rc <= 0 THROW 50002, '_STRG_ALLOC_ITEM_NoTX no devolvio un ID', 1;
        SET @id64 = @rc;
        UPDATE dbo._Inventory SET ItemID = @id64 WHERE CharID = @CharID AND Slot = @vSlot;
    END

    UPDATE dbo._Items SET
        RefItemID = @refId, OptLevel = @opt, Variance = CASE WHEN @equipo = 1 THEN @VAR_MAX ELSE 0 END, Data = @data,
        MagParamNum = 0,
        MagParam1 = 0, MagParam2 = 0, MagParam3 = 0, MagParam4 = 0, MagParam5 = 0, MagParam6 = 0,
        MagParam7 = 0, MagParam8 = 0, MagParam9 = 0, MagParam10 = 0, MagParam11 = 0, MagParam12 = 0
    WHERE ID64 = @id64;

    DELETE SRO_WEB_GAME.dbo.WebCharInventoryEk WHERE CharID = @CharID AND Kap = 'bag' AND Slot = @bSlot;
    IF @equipo = 1
        INSERT SRO_WEB_GAME.dbo.WebCharInventoryEk (CharID, Kap, Slot, EkJson)
        VALUES (@CharID, 'bag', @bSlot, CONCAT('{"itemId":"', @itemId, '","maxDur":', @data, '}'));

    FETCH NEXT FROM c INTO @vSlot, @bSlot, @itemId, @refId, @data, @opt, @equipo;
END
CLOSE c; DEALLOCATE c;

/* ---------- mucha MP ---------- */
UPDATE dbo._Char SET Intellect = 5000, MP = 238992 WHERE CharID = @CharID;

COMMIT;

/* ---------- comprobacion ---------- */
SELECT i.Slot, r.CodeName128, it.OptLevel, it.Data, p.InUse
FROM dbo._Inventory i JOIN dbo._Items it ON it.ID64 = i.ItemID
JOIN dbo._RefObjCommon r ON r.ID = it.RefItemID
JOIN dbo._ItemPool p ON p.ItemID = i.ItemID
WHERE i.CharID = @CharID AND i.Slot BETWEEN 22 AND 27 ORDER BY i.Slot;
SELECT Strength, Intellect, HP, MP FROM dbo._Char WHERE CharID = @CharID;
