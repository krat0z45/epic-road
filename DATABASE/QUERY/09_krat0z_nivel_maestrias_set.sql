/* =============================================================================
 * 09_krat0z_nivel_maestrias_set.sql
 *
 * Personaje krat0z (CharID 4, europea, ropa + espada y escudo):
 *   - Nivel 80 (maximo del servidor: data/progress.json sabitler.maxLevel)
 *     + 3 puntos de stat por cada nivel subido (igual que al subir jugando)
 *   - 10.000.000 de SP para aprender habilidades
 *   - Las 6 maestrias europeas a nivel 80 (supera el limite normal de nivel x 2)
 *   - Set Gold Sealed Virgo (grado 8, el ultimo del catalogo): ropa completa,
 *     espada, escudo, pendiente, collar y 2 anillos, con stats al maximo
 *     (Variance = 2^35-1) y durabilidad maxima.
 *
 * EJECUTAR SOLO CON EL PERSONAJE DESCONECTADO: si esta en el juego, el
 * servidor sobrescribe estos datos en su guardado automatico.
 * ============================================================================= */
SET XACT_ABORT ON;
SET NOCOUNT ON;
USE SRO_VT_SHARD;

DECLARE @CharID int = (SELECT CharID FROM dbo._Char WHERE CharName16 = N'krat0z');
IF @CharID IS NULL THROW 50000, 'No existe el personaje krat0z', 1;

BEGIN TRAN;

/* ---------- nivel, stats, SP, vida ---------- */
UPDATE dbo._Char SET
    RemainStatPoint  = RemainStatPoint + (80 - CurLevel) * 3,
    CurLevel         = 80,
    MaxLevel         = CASE WHEN MaxLevel < 80 THEN 80 ELSE MaxLevel END,
    ExpOffset        = 0,
    RemainSkillPoint = 10000000,
    HP               = 2000000000,   -- el servidor lo recorta a la vida maxima al entrar
    MP               = 2000000000
WHERE CharID = @CharID AND CurLevel < 80;

UPDATE dbo._Char SET RemainSkillPoint = 10000000, HP = 2000000000, MP = 2000000000
WHERE CharID = @CharID AND CurLevel >= 80;

/* ---------- maestrias europeas: warrior 513, wizard 514, rogue 515,
              warlock 516, bard 517, cleric 518 ---------- */
UPDATE m SET Level = 80
FROM dbo._CharSkillMastery m
WHERE m.CharID = @CharID AND m.MasteryID BETWEEN 513 AND 518;

INSERT dbo._CharSkillMastery (CharID, MasteryID, Level)
SELECT @CharID, v.id, 80
FROM (VALUES (513),(514),(515),(516),(517),(518)) v(id)
WHERE NOT EXISTS (SELECT 1 FROM dbo._CharSkillMastery m WHERE m.CharID = @CharID AND m.MasteryID = v.id);

/* ---------- set Gold Sealed Virgo (version femenina) ----------
   vSlot = _Inventory.Slot de vSRO | eSlot = indice de equipo del juego
   (kalicilik.js KUSAM_YUVALARI) para WebCharInventoryEk | dur = durabilidad max */
DECLARE @set TABLE (vSlot tinyint, eSlot int, itemId varchar(40), refId int, dur int);
INSERT @set VALUES
 ( 0,  2, 'eu_clothes08_head_gold',     14430,  87),
 ( 1,  4, 'eu_clothes08_chest_gold',    14538,  88),
 ( 2,  3, 'eu_clothes08_shoulder_gold', 14502,  86),
 ( 3,  5, 'eu_clothes08_gloves_gold',   14610,  86),
 ( 4,  6, 'eu_clothes08_pants_gold',    14574,  88),
 ( 5,  7, 'eu_clothes08_boots_gold',    14646,  87),
 ( 6,  0, 'eu_sword08_gold',            11280, 124),
 ( 7,  1, 'eu_shield08_gold',           11604, 108),
 ( 8, 11, 'eu_earring08_gold',          14826,   0),
 ( 9, 12, 'eu_necklace08_gold',         14862,   0),
 (10, 13, 'eu_ring08_gold',             14790,   0),
 (11, 14, 'eu_ring08_gold',             14790,   0);

DECLARE @VAR_MAX bigint = 34359738367;   -- 7 grupos x 5 bits = tiradas 31/31

DECLARE @vSlot tinyint, @eSlot int, @itemId varchar(40), @refId int, @dur int, @id64 bigint, @rc int, @sn bigint;
DECLARE c CURSOR LOCAL FAST_FORWARD FOR SELECT vSlot, eSlot, itemId, refId, dur FROM @set;
OPEN c;
FETCH NEXT FROM c INTO @vSlot, @eSlot, @itemId, @refId, @dur;
WHILE @@FETCH_STATUS = 0
BEGIN
    SELECT @id64 = ItemID FROM dbo._Inventory WHERE CharID = @CharID AND Slot = @vSlot;
    IF @id64 IS NULL THROW 50001, 'Falta la fila de _Inventory para un hueco de equipo', 1;

    IF @id64 = 0
    BEGIN
        -- mismo camino que kalicilik.js: el procedimiento de vSRO reserva la fila
        SET @sn = 0;
        EXEC @rc = dbo._STRG_ALLOC_ITEM_NoTX @sn OUTPUT;
        IF @rc <= 0 THROW 50002, '_STRG_ALLOC_ITEM_NoTX no devolvio un ID', 1;
        SET @id64 = @rc;
        UPDATE dbo._Inventory SET ItemID = @id64 WHERE CharID = @CharID AND Slot = @vSlot;
    END

    UPDATE dbo._Items SET
        RefItemID = @refId, OptLevel = 0, Variance = @VAR_MAX,
        Data = CASE WHEN @dur > 0 THEN @dur ELSE 1 END,
        MagParamNum = 0,
        MagParam1 = 0, MagParam2 = 0, MagParam3 = 0, MagParam4 = 0, MagParam5 = 0, MagParam6 = 0,
        MagParam7 = 0, MagParam8 = 0, MagParam9 = 0, MagParam10 = 0, MagParam11 = 0, MagParam12 = 0
    WHERE ID64 = @id64;

    -- durabilidad maxima que usa el servidor (si no, heredaria la del objeto viejo)
    DELETE SRO_WEB_GAME.dbo.WebCharInventoryEk WHERE CharID = @CharID AND Kap = 'equip' AND Slot = @eSlot;
    IF @dur > 0
        INSERT SRO_WEB_GAME.dbo.WebCharInventoryEk (CharID, Kap, Slot, EkJson)
        VALUES (@CharID, 'equip', @eSlot, CONCAT('{"itemId":"', @itemId, '","maxDur":', @dur, '}'));

    FETCH NEXT FROM c INTO @vSlot, @eSlot, @itemId, @refId, @dur;
END
CLOSE c; DEALLOCATE c;

COMMIT;

/* ---------- comprobacion ---------- */
SELECT CharName16, CurLevel, RemainStatPoint, RemainSkillPoint FROM dbo._Char WHERE CharID = @CharID;
SELECT MasteryID, Level FROM dbo._CharSkillMastery WHERE CharID = @CharID ORDER BY MasteryID;
SELECT i.Slot, r.CodeName128, it.OptLevel, it.Data, it.Variance
FROM dbo._Inventory i JOIN dbo._Items it ON it.ID64 = i.ItemID
JOIN dbo._RefObjCommon r ON r.ID = it.RefItemID
WHERE i.CharID = @CharID AND i.Slot <= 11 ORDER BY i.Slot;
