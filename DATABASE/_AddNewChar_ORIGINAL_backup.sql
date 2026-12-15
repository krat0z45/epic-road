CREATE   PROCEDURE [dbo].[_AddNewChar]    
@UserJID   INT,    
--@CharSlot   INT,    
@RefCharID   INT,    
@CharName   varchar (64),    
@CharScale   tinyINT,    
@StartRegionID  INT,    
@StartPos_X   real,    
@StartPos_Y   real,    
@StartPos_Z   real,    
@DefaultTeleport INT,    
@RefMailID   INT,    
@RefPantsID   INT,    
@RefBootsID   INT,    
@RefWeaponID  INT,    
@RefShield   INT,    
@DurMail   tinyINT,    
@DurPants   tinyINT,    
@DurBoots   tinyINT,    
@DurWeapon   tinyINT,    
@DurShield   tinyINT,    
@DefaultArrow  INT      
AS    
    
SET NOCOUNT ON      

	DECLARE @Slot  INT        
	DECLARE @temp  INT        
	        
	DECLARE @NewCharID  INT        
	SET @NewCharID = 0        
 

 DECLARE @RefHandID INT
 ,@RefHatID INT
 ,@RefShoulderID INT
 ,@RefEarringID INT
 ,@RefRingID INT
 ,@RefNeckID INT
 ,@DurHand INT
 ,@DurHat INT
 ,@DurShoulder INT
 ,@DurEarring INT
 ,@DurRing INT
 ,@DurNeck INT
 
 --Male Clothes Chinese
 IF (@RefMailID = 3643)
	BEGIN
		SELECT TOP 1 @RefHandID =  ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_M_CLOTHES_01_AA_A_RARE'
		SELECT TOP 1 @RefMailID =  ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_M_CLOTHES_01_BA_A_RARE'
		SELECT TOP 1 @RefBootsID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_M_CLOTHES_01_FA_A_RARE'
		SELECT TOP 1 @RefHatID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_M_CLOTHES_01_HA_A_RARE'
		SELECT TOP 1 @RefPantsID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_M_CLOTHES_01_LA_A_RARE'
		SELECT TOP 1 @RefShoulderID= ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_M_CLOTHES_01_SA_A_RARE'
		SELECT TOP 1 @RefEarringID= ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_EARRING_01_A_RARE'
		SELECT TOP 1 @RefNeckID =  ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_NECKLACE_01_A_RARE'
		SELECT TOP 1 @RefRingID =  ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_RING_01_A_RARE'
	END
 
 --Male Heavy Armor Chinese
 ELSE IF (@RefMailID = 3637) 
	BEGIN
		SELECT TOP 1 @RefHandID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_M_HEAVY_01_AA_A_RARE'
		SELECT TOP 1 @RefMailID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_M_HEAVY_01_BA_A_RARE'
		SELECT TOP 1 @RefBootsID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_M_HEAVY_01_FA_A_RARE'
		SELECT TOP 1 @RefHatID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_M_HEAVY_01_HA_A_RARE'
		SELECT TOP 1 @RefPantsID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_M_HEAVY_01_LA_A_RARE'
		SELECT TOP 1 @RefShoulderID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_M_HEAVY_01_SA_A_RARE'
		SELECT TOP 1 @RefEarringID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_EARRING_01_A_RARE'
		SELECT TOP 1 @RefNeckID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_NECKLACE_01_A_RARE'
		SELECT TOP 1 @RefRingID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_RING_01_A_RARE'
	END
 
 --Male Light Armor Chinese
 ELSE IF (@RefMailID = 3640) BEGIN
	SELECT TOP 1 @RefHandID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_M_LIGHT_01_AA_A_RARE'
	SELECT TOP 1 @RefMailID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_M_LIGHT_01_BA_A_RARE'
	SELECT TOP 1 @RefBootsID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_M_LIGHT_01_FA_A_RARE'
	SELECT TOP 1 @RefHatID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_M_LIGHT_01_HA_A_RARE'
	SELECT TOP 1 @RefPantsID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_M_LIGHT_01_LA_A_RARE'
	SELECT TOP 1 @RefShoulderID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_M_LIGHT_01_SA_A_RARE'
	SELECT TOP 1 @RefEarringID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_EARRING_01_A_RARE'
	SELECT TOP 1 @RefNeckID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_NECKLACE_01_A_RARE'
	SELECT TOP 1 @RefRingID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_RING_01_A_RARE'
 END
 
 --Female Clothes Chinese
 ELSE IF (@RefMailID = 3652) BEGIN
	SELECT TOP 1 @RefHandID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_W_CLOTHES_01_AA_A_RARE'
	SELECT TOP 1 @RefMailID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_W_CLOTHES_01_BA_A_RARE'
	SELECT TOP 1 @RefBootsID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_W_CLOTHES_01_FA_A_RARE'
	SELECT TOP 1 @RefHatID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_W_CLOTHES_01_HA_A_RARE'
	SELECT TOP 1 @RefPantsID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_W_CLOTHES_01_LA_A_RARE'
	SELECT TOP 1 @RefShoulderID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_W_CLOTHES_01_SA_A_RARE'
	SELECT TOP 1 @RefEarringID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_EARRING_01_A_RARE'
	SELECT TOP 1 @RefNeckID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_NECKLACE_01_A_RARE'
	SELECT TOP 1 @RefRingID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_RING_01_A_RARE'
 END
 
 --Female Heavy Armor Chinese
 ELSE IF (@RefMailID = 3646) BEGIN
	SELECT TOP 1 @RefHandID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_W_HEAVY_01_AA_A_RARE'
	SELECT TOP 1 @RefMailID =  ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_W_HEAVY_01_BA_A_RARE'
	SELECT TOP 1 @RefBootsID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_W_HEAVY_01_FA_A_RARE'
	SELECT TOP 1 @RefHatID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_W_HEAVY_01_HA_A_RARE'
	SELECT TOP 1 @RefPantsID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_W_HEAVY_01_LA_A_RARE'
	SELECT TOP 1 @RefShoulderID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_W_HEAVY_01_SA_A_RARE'
	SELECT TOP 1 @RefEarringID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_EARRING_01_A_RARE'
	SELECT TOP 1 @RefNeckID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_NECKLACE_01_A_RARE'
	SELECT TOP 1 @RefRingID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_RING_01_A_RARE'
 END
 
 --Female Light Armor Chinese
 ELSE IF (@RefMailID = 3649) BEGIN
	SELECT TOP 1 @RefHandID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_W_LIGHT_01_AA_A_RARE'
	SELECT TOP 1 @RefMailID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_W_LIGHT_01_BA_A_RARE'
	SELECT TOP 1 @RefBootsID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_W_LIGHT_01_FA_A_RARE'
	SELECT TOP 1 @RefHatID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_W_LIGHT_01_HA_A_RARE'
	SELECT TOP 1 @RefPantsID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_W_LIGHT_01_LA_A_RARE'
	SELECT TOP 1 @RefShoulderID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_W_LIGHT_01_SA_A_RARE'
	SELECT TOP 1 @RefEarringID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_EARRING_01_A_RARE'
	SELECT TOP 1 @RefNeckID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_NECKLACE_01_A_RARE'
	SELECT TOP 1 @RefRingID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_RING_01_A_RARE'
 END
 
 --Male Clothes Europe
 ELSE IF (@RefMailID = 11623) BEGIN
	SELECT TOP 1 @RefHandID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_M_CLOTHES_01_AA_A_RARE'
	SELECT TOP 1 @RefMailID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_M_CLOTHES_01_BA_A_RARE'
	SELECT TOP 1 @RefBootsID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_M_CLOTHES_01_FA_A_RARE'
	SELECT TOP 1 @RefHatID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_M_CLOTHES_01_HA_A_RARE'
	SELECT TOP 1 @RefPantsID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_M_CLOTHES_01_LA_A_RARE'
	SELECT TOP 1 @RefShoulderID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_M_CLOTHES_01_SA_A_RARE'
	SELECT TOP 1 @RefEarringID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_EARRING_01_A_RARE'
	SELECT TOP 1 @RefNeckID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_NECKLACE_01_A_RARE'
	SELECT TOP 1 @RefRingID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_RING_01_A_RARE'
 END
 
 --Male Heavy Armor Europe
 ELSE IF (@RefMailID = 11617) BEGIN
	SELECT TOP 1 @RefHandID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_M_HEAVY_01_AA_A_RARE'
	SELECT TOP 1 @RefMailID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_M_HEAVY_01_BA_A_RARE'
	SELECT TOP 1 @RefBootsID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_M_HEAVY_01_FA_A_RARE'
	SELECT TOP 1 @RefHatID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_M_HEAVY_01_HA_A_RARE'
	SELECT TOP 1 @RefPantsID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_M_HEAVY_01_LA_A_RARE'
	SELECT TOP 1 @RefShoulderID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_M_HEAVY_01_SA_A_RARE'
	SELECT TOP 1 @RefEarringID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_EARRING_01_A_RARE'
	SELECT TOP 1 @RefNeckID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_NECKLACE_01_A_RARE'
	SELECT TOP 1 @RefRingID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_RING_01_A_RARE'
 END
 
 --Male Light Armor Europe
 ELSE IF (@RefMailID = 11620) BEGIN
	SELECT TOP 1 @RefHandID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_M_LIGHT_01_AA_A_RARE'
	SELECT TOP 1 @RefMailID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_M_LIGHT_01_BA_A_RARE'
	SELECT TOP 1 @RefBootsID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_M_LIGHT_01_FA_A_RARE'
	SELECT TOP 1 @RefHatID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_M_LIGHT_01_HA_A_RARE'
	SELECT TOP 1 @RefPantsID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_M_LIGHT_01_LA_A_RARE'
	SELECT TOP 1 @RefShoulderID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_M_LIGHT_01_SA_A_RARE'
	SELECT TOP 1 @RefEarringID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_EARRING_01_A_RARE'
	SELECT TOP 1 @RefNeckID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_NECKLACE_01_A_RARE'
	SELECT TOP 1 @RefRingID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_RING_01_A_RARE'
 END
 
 --Female Clothes Europe
 ELSE IF (@RefMailID = 11632) BEGIN
	SELECT TOP  1 @RefHandID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_W_CLOTHES_01_AA_A_RARE'
	SELECT TOP  1 @RefMailID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_W_CLOTHES_01_BA_A_RARE'
	SELECT TOP  1 @RefBootsID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_W_CLOTHES_01_FA_A_RARE'
	SELECT TOP  1 @RefHatID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_W_CLOTHES_01_HA_A_RARE'
	SELECT TOP  1 @RefPantsID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_W_CLOTHES_01_LA_A_RARE'
	SELECT TOP  1 @RefShoulderID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_W_CLOTHES_01_SA_A_RARE'
	SELECT TOP  1 @RefEarringID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_EARRING_01_A_RARE'
	SELECT TOP  1 @RefNeckID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_NECKLACE_01_A_RARE'
	SELECT TOP  1 @RefRingID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_RING_01_A_RARE'
 END
 
 --Female Heavy Armor Europe
 ELSE IF (@RefMailID = 11626) BEGIN
	SELECT TOP 1 @RefHandID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_W_HEAVY_01_AA_A_RARE'
	SELECT TOP 1 @RefMailID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_W_HEAVY_01_BA_A_RARE'
	SELECT TOP 1 @RefBootsID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_W_HEAVY_01_FA_A_RARE'
	SELECT TOP 1 @RefHatID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_W_HEAVY_01_HA_A_RARE'
	SELECT TOP 1 @RefPantsID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_W_HEAVY_01_LA_A_RARE'
	SELECT TOP 1 @RefShoulderID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_W_HEAVY_01_SA_A_RARE'
	SELECT TOP 1 @RefEarringID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_EARRING_01_A_RARE'
	SELECT TOP 1 @RefNeckID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_NECKLACE_01_A_RARE'
	SELECT TOP 1 @RefRingID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_RING_01_A_RARE'
 END
 
 --Female Light Armor Europe
 ELSE IF (@RefMailID = 11629) BEGIN
	SELECT TOP 1 @RefHandID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_W_LIGHT_01_AA_A_RARE'
	SELECT TOP 1 @RefMailID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_W_LIGHT_01_BA_A_RARE'
	SELECT TOP 1 @RefBootsID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_W_LIGHT_01_FA_A_RARE'
	SELECT TOP 1 @RefHatID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_W_LIGHT_01_HA_A_RARE'
	SELECT TOP 1 @RefPantsID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_W_LIGHT_01_LA_A_RARE'
	SELECT TOP 1 @RefShoulderID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_W_LIGHT_01_SA_A_RARE'
	SELECT TOP 1 @RefEarringID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_EARRING_01_A_RARE'
	SELECT TOP 1 @RefNeckID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_NECKLACE_01_A_RARE'
	SELECT TOP 1 @RefRingID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_RING_01_A_RARE'
 END
 
 --Shield Chinese
 IF (@RefShield = 10886) BEGIN
	SELECT TOP 1 @RefShield = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_SHIELD_01_A_RARE'
 END
 
 --Shield Europe
 IF (@RefShield = 10896) BEGIN
	SELECT TOP 1  @RefShield = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_SHIELD_01_A_RARE'
 END
 
 --Blade Chinese
 IF (@RefWeaponID = 3633) BEGIN
	SELECT TOP 1 @RefWeaponID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_BLADE_01_A_RARE'
 END
 
 --Bow Chinese
 IF (@RefWeaponID = 3636) BEGIN
	SELECT TOP 1 @RefWeaponID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_BOW_01_A_RARE'
 END
 
 --Spear Chinese
 IF (@RefWeaponID = 3634) BEGIN
	SELECT TOP 1 @RefWeaponID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_SPEAR_01_A_RARE'
 END
 
 --Sword Chinese
 IF (@RefWeaponID = 3632) BEGIN
	SELECT TOP 1 @RefWeaponID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_SWORD_01_A_RARE'
 END
 
 --Glavie Chinese
 IF (@RefWeaponID = 3635) BEGIN
	SELECT TOP 1 @RefWeaponID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_CH_TBLADE_01_A_RARE'
 END
 
 --Axe Europe
 IF (@RefWeaponID = 10890) BEGIN
	SELECT TOP 1 @RefWeaponID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_AXE_01_A_RARE'
 END
 
 --XBow Europe
 IF (@RefWeaponID = 10891) BEGIN
	SELECT TOP 1 @RefWeaponID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_CROSSBOW_01_A_RARE'
 END
 
 --Dagger Europe
 IF (@RefWeaponID = 10887) BEGIN
	SELECT TOP 1 @RefWeaponID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_DAGGER_01_A_RARE'
 END
 
 --Darkstaff Europe
 IF (@RefWeaponID = 10892) BEGIN
	SELECT TOP 1 @RefWeaponID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_DARKSTAFF_01_A_RARE'
 END
 
 --Harp Europe
 IF (@RefWeaponID = 10894) BEGIN
	SELECT TOP 1 @RefWeaponID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_HARP_01_A_RARE'
 END
 
 --Cleric Rod Europe
 IF (@RefWeaponID = 10895) BEGIN
	SELECT TOP 1 @RefWeaponID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_STAFF_01_A_RARE'
 END
 
 --Sword Europe
 IF (@RefWeaponID = 10888) BEGIN
	SELECT TOP 1 @RefWeaponID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_SWORD_01_A_RARE'
 END
 
 --Staff Europe
 IF (@RefWeaponID = 10893) BEGIN
	SELECT TOP 1 @RefWeaponID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_TSTAFF_01_A_RARE'
 END
 
 --Twohand Sword Europe
 IF (@RefWeaponID = 10889) BEGIN
	SELECT TOP 1 @RefWeaponID = ID FROM _RefObjCommon WITH(NOLOCK)WHERE CodeName128='ITEM_EU_TSWORD_01_A_RARE'
 END
 
 --Select Durability
 SELECT TOP 1 @DurHand = Dur_L from _RefObjItem WITH(NOLOCK) WHERE ID = (SELECT TOP 1  Link FROM _RefObjCommon WITH(NOLOCK)where ID = @RefHandID)
 SELECT TOP 1 @DurMail = Dur_L from _RefObjItem WITH(NOLOCK) WHERE ID = (SELECT TOP 1  Link FROM _RefObjCommon WITH(NOLOCK)where ID = @RefMailID)
 SELECT TOP 1 @DurBoots = Dur_L from _RefObjItem WITH(NOLOCK) WHERE ID = (SELECT TOP 1  Link FROM _RefObjCommon WITH(NOLOCK)where ID = @RefBootsID)
 SELECT TOP 1 @DurHat = Dur_L from _RefObjItem WITH(NOLOCK) WHERE ID = (SELECT TOP 1  Link FROM _RefObjCommon WITH(NOLOCK)where ID = @RefHatID)
 SELECT TOP 1 @DurPants = Dur_L from _RefObjItem WITH(NOLOCK) WHERE ID = (SELECT TOP 1  Link FROM _RefObjCommon WITH(NOLOCK)where ID = @RefPantsID)
 SELECT TOP 1 @DurShoulder = Dur_L from _RefObjItem WITH(NOLOCK) WHERE ID = (SELECT TOP 1  Link FROM _RefObjCommon WITH(NOLOCK)where ID = @RefShoulderID)
 SELECT TOP 1 @DurWeapon = Dur_L from _RefObjItem WITH(NOLOCK) WHERE ID = (SELECT TOP 1  Link FROM _RefObjCommon WITH(NOLOCK)where ID = @RefWeaponID)
 SELECT TOP 1 @DurShield = Dur_L from _RefObjItem WITH(NOLOCK) WHERE ID = (SELECT TOP 1  Link FROM _RefObjCommon WITH(NOLOCK)where ID = @RefShield)
 SELECT TOP 1 @DurEarring = Dur_L from _RefObjItem WITH(NOLOCK) WHERE ID = (SELECT TOP 1  Link FROM _RefObjCommon WITH(NOLOCK)where ID = @RefEarringID)
 SELECT TOP 1 @DurRing = Dur_L from _RefObjItem WITH(NOLOCK) WHERE ID = (SELECT TOP 1  Link FROM _RefObjCommon WITH(NOLOCK)where ID = @RefRingID)
 SELECT TOP 1 @DurNeck = Dur_L from _RefObjItem WITH(NOLOCK) WHERE ID = (SELECT TOP 1  Link FROM _RefObjCommon WITH(NOLOCK)where ID = @RefNeckID)
 -- Initial Equip Edit by LemoniscooL
 
 --set @StartRegionID=25000
 -----------------------------------------------------------------------------    
 -- 1. ??? ?? ??? valid? ???, ??? ???? ??? ?? ????.    
 -----------------------------------------------------------------------------    
    
	-- start by novice.        
	SELECT @temp = count(CharID) FROM _User WITH (NOLOCK) WHERE UserJID = @UserJID        
	      
	IF (@temp >= 4)        
	BEGIN        
		-- ³Ê¹« ¸¹ÀÚ³ª        
		RETURN -2        
	END        
	-- finish by novice.        
    
	-----------------------------------------------------------------------------        
	-- 2. Ä³¸¯ÅÍ Ãß°¡ÇÏ±â        
	-----------------------------------------------------------------------------        
	IF (@CharScale > 68) -- 0100 0100 --> 68 ÀÌ´Ù!        
	BEGIN        
		-- Ä³¸¯ÅÍ »ý¼º ½ÇÆÐ! ½ºÄÉÀÏ °ªÀÌ ÀÌ»óÇÏ´Ù!         
		RETURN -3        
	END
        
	EXEC @temp = _IsExistingCharName @CharName        
	IF (@temp <> 0)        
	BEGIN        
		-- ÀÌ¹Ì »ç¿ëÁßÀÎ ÀÌ¸§ÀÌ¶ó´Âµ¥?        
		RETURN -4        
	END        
    
BEGIN TRANSACTION
    
	-- ÀÎ´ø½Ã½ºÅÛÀÌ Àû¿ëµÇ¸é¼­ ¸¶Áö¸·¿¡ WorldID¿Í 1°ªÀ» ´õ ³Ö¾î ÁÖ¾ú´Ù!      
	INSERT INTO _Char (RefObjID, CharName16, Scale, Strength, Intellect, LatestRegion,PosX, PosY, PosZ, AppointedTeleport, InventorySize,      
				LastLogout, CurLevel, MaxLevel, RemainGold, RemainStatPoint, RemainSkillPoint, HP, MP, JobLvl_Trader, JobLvl_Hunter, JobLvl_Robber, WorldID)      
	VALUES (@RefCharID, @CharName, @CharScale, 20, 20, 25000,993,0,130, 2094, 109,      
				GETDATE(), 1, 1, 2000000, 0, 5000000, 200,200, 1, 1, 1, 1) 
			/*	INSERT INTO _Char (RefObjID, CharName16, Scale, Strength, Intellect, LatestRegion,PosX, PosY, PosZ, AppointedTeleport, InventorySize,      
				LastLogout, CurLevel, MaxLevel, RemainGold, RemainStatPoint, RemainSkillPoint, HP, MP, JobLvl_Trader, JobLvl_Hunter, JobLvl_Robber, WorldID)      
	VALUES (@RefCharID, @CharName, @CharScale, 129, 129, 26265,1036,-106,1108, 2095, 109,   
				GETDATE(), 110, 110, 20000000000, 327, 10000000, 200,200, 1, 1, 1, 1)*/

				
	SET @NewCharID = @@IDENTITY        
	IF (@@ERROR <> 0 OR @@ROWCOUNT = 0)        
	BEGIN        
		-- Ä³¸¯ÅÍ »ý¼º ½ÇÆÐ!        
		ROLLBACK TRANSACTION        
		RETURN -5        
	END        
	-- start by novice.        
	-- ÀÌÁ¦ Slot ¾È¾´´Ù.. ±×³É Insert ¸¸..        
	INSERT INTO _User VALUES (@UserJID, @NewCharID)        
	-- finish by novice.        
    
    
	 -----------------------------------------------------------------------------        
	 -- 3-1. Àåºñ ½½·Ô Ã¤¿ì±â        
	 -- [ÀÎº¥Åä¸® ½½·Ô 96°³] + [Àåºñ½½·Ô 13°³] <- ÀÎº¥Åä¸® È®Àå ¼­ºñ½º ÈÄ 48°³¿¡¼­ 96°³·Î Áõ°¡!!!(woos0)
	 -----------------------------------------------------------------------------        
	 --PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!        
	 INSERT INTO _Inventory(CharID, Slot, ItemID)        
	  SELECT @NewCharID, cnt, 0        
	   FROM _RefDummySlot with( nolock )       
	    WHERE cnt < 109        

	      
	IF (@@ERROR <> 0)        
	BEGIN        
		-- ÀÎº¥Åä¸® »ý¼º ½ÇÆÐ!        
		ROLLBACK TRANSACTION        
		RETURN -7         
	END        
 -- PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!    
     
 -- ???? ??? ???? ?? ????...    
 /* ?? ???  ???? ??.    
  0: EQUIP_SLOT_HELM    
  1: EQUIP_SLOT_MAIL,    
  2: EQUIP_SLOT_SHOULDERGUARD,    
  3: EQUIP_SLOT_GAUNTLET,    
  4: EQUIP_SLOT_PANTS,    
  5: EQUIP_SLOT_BOOTS,    
  6: EQUIP_SLOT_WEAPON,    
  7: EQUIP_SLOT_SHIELD or ARROW,    
  8: EQUIP_SLOT_EARRING,    
  9: EQUIP_SLOT_NECKLACE,    
 10: EQUIP_SLOT_L_RING,    
 11: EQUIP_SLOT_R_RING,    
 */    

 -- Initial Equip Edit by LemoniscooL
 DECLARE @ItemID BIGINT    
 SET @ItemID = 0    
 -- Chest
 IF (@RefMailID <> 0) BEGIN
	EXEC @ItemID =  _FN_ADD_INITIAL_EQUIP @NewCharID, 1, @RefMailID, @DurMail
	IF (@ItemID <= 0) BEGIN
		ROLLBACK TRANSACTION
		RETURN -8
	END
 END
 -- Hand
 IF (@RefHandID <> 0) BEGIN
	EXEC @ItemID =  _FN_ADD_INITIAL_EQUIP @NewCharID, 3, @RefHandID, @DurHand
	IF (@ItemID <= 0) BEGIN
		ROLLBACK TRANSACTION
		RETURN -8
	END
 END
 -- Hat
 IF (@RefHatID <> 0) BEGIN
	EXEC @ItemID =  _FN_ADD_INITIAL_EQUIP @NewCharID, 0, @RefHatID, @DurHat
	IF (@ItemID <= 0) BEGIN
		ROLLBACK TRANSACTION
		RETURN -8
	END
 END
 -- Shoulder
 IF (@RefShoulderID <> 0) BEGIN
	EXEC @ItemID =  _FN_ADD_INITIAL_EQUIP @NewCharID, 2, @RefShoulderID, @DurShoulder
	IF (@ItemID <= 0) BEGIN
		ROLLBACK TRANSACTION
		RETURN -8
	END
 END
 -- Pants 
 IF (@RefPantsID <> 0) BEGIN    
	EXEC @ItemID =  _FN_ADD_INITIAL_EQUIP @NewCharID, 4, @RefPantsID, @DurPants
	IF (@ItemID <= 0) BEGIN    
		ROLLBACK TRANSACTION    
		RETURN -9    
	END    
 END    
 -- Boots    
 IF (@RefBootsID <> 0) BEGIN    
	EXEC @ItemID =  _FN_ADD_INITIAL_EQUIP @NewCharID, 5, @RefBootsID, @DurBoots
	IF (@ItemID <= 0) BEGIN    
		ROLLBACK TRANSACTION    
		RETURN -10    
	END    
 END    
 -- Weapon    
 IF (@RefWeaponID <> 0) BEGIN   
	EXEC @ItemID =  _FN_ADD_INITIAL_EQUIP @NewCharID, 6, @RefWeaponID, @DurWeapon
	IF (@ItemID <= 0) BEGIN    
		ROLLBACK TRANSACTION    
		RETURN -11    
	END    
 END    
 -- Shield
 IF (@RefShield <> 0) BEGIN    
	EXEC @ItemID =  _FN_ADD_INITIAL_EQUIP @NewCharID, 7, @RefShield, @DurShield
	IF (@ItemID <= 0) BEGIN    
		ROLLBACK TRANSACTION    
		RETURN -12    
	END    
 END    
 -- Arror/Bolt
 IF (@DefaultArrow <> 0) BEGIN    
	EXEC @ItemID =  _FN_ADD_INITIAL_EQUIP @NewCharID, 7, @DefaultArrow, 250
	IF (@ItemID <= 0) BEGIN    
		ROLLBACK TRANSACTION    
		RETURN -13    
	END    
 END
 -- Earring
 IF (@RefEarringID <> 0) BEGIN
	EXEC @ItemID =  _FN_ADD_INITIAL_EQUIP @NewCharID, 9, @RefEarringID, @DurEarring
	IF (@ItemID <= 0) BEGIN
		ROLLBACK TRANSACTION
		RETURN -8
	END
 END
 -- Ring 1
 IF (@RefRingID <> 0) BEGIN
	EXEC @ItemID =  _FN_ADD_INITIAL_EQUIP @NewCharID, 11, @RefRingID, @DurRing
	IF (@ItemID <= 0) BEGIN
		ROLLBACK TRANSACTION
		RETURN -8
	END
 END
 -- Ring 2
 IF (@RefRingID <> 0) BEGIN
	EXEC @ItemID =  _FN_ADD_INITIAL_EQUIP @NewCharID, 12, @RefRingID, @DurRing
	IF (@ItemID <= 0) BEGIN
		ROLLBACK TRANSACTION
		RETURN -8
	END
 END
 -- Necklace
 IF (@RefNeckID <> 0) BEGIN
	EXEC @ItemID =  _FN_ADD_INITIAL_EQUIP @NewCharID, 10, @RefNeckID, @DurNeck
	IF (@ItemID <= 0) BEGIN
		ROLLBACK TRANSACTION
		RETURN -8
	END
 END
 -- Initial Equip Edit by LemoniscooL
     
	 -----------------------------------------------------------------------------        
	 -- 3-2. ¾Æ¹ÙÅ¸ Inventory ½½·Ô Ã¤¿ì±â        
	 -- [¾Æ¹ÙÅ¸ ÀÎº¥Åä¸® ½½·Ô 5°³]
	 -- APPLY_AVATAR_SYSTEMÀÌ Àû¿ëµÇ¸é¼­ Ãß°¡µÇ´Â ºÎºÐ
	 -----------------------------------------------------------------------------        
	 --PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!        
	 INSERT INTO _InventoryForAvatar(CharID, Slot, ItemID)        
	  SELECT @NewCharID, cnt, 0
	   FROM _RefDummySlot with( nolock )       
	    WHERE cnt < 5

	      
	IF (@@ERROR <> 0)        
	BEGIN        
		-- ¾Æ¹ÙÅ¸ ÀÎº¥Åä¸® »ý¼º ½ÇÆÐ!        
		ROLLBACK TRANSACTION        
		RETURN -14
	END        
	--PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!PATCH WARNING!!!        
	      
	-----------------------------------------------------------------------------        
	-- default skill³Ö¾îÁÖ±â        
	-----------------------------------------------------------------------------        
	DECLARE @country tinyINT        
	EXEC @country = _GetObjCountry @RefCharID        
	       
	INSERT INTO _CharSkillMastery (CharID, MasteryID, Level)        
	SELECT @NewCharID, MasteryID, 0        
	FROM _RefCharDefault_SkillMastery  with(nolock)      
	WHERE Race = @country or Race = 3        
	IF (@@error <> 0)        
	BEGIN        
		ROLLBACK TRANSACTION        
		RETURN -15        
	END        
	INSERT INTO _CharSkill (CharID,SkillID,Enable)        
	SELECT @NewCharID, SkillID, 1        
	FROM  _RefCharDefault_Skill  with(nolock)      
	WHERE Race = @country or Race = 3        
	IF (@@error <> 0)        
	BEGIN        
		ROLLBACK TRANSACTION        
		RETURN -16        
	END        
	-----------------------------------------------------------------------------        
	-- ±âº» Äù½ºÆ® ³Ö¾îÁÖ±â
	-----------------------------------------------------------------------------        
	INSERT INTO _CharQuest (CharID, QuestID, Status, AchievementCount, StartTime, EndTime, QuestData1, QuestData2)        
	SELECT @NewCharID, ID, 1, 0, getdate(), getdate(), 0, 0        
	FROM _RefQuest
	WHERE CodeName in (SELECT CodeName FROM _RefCharDefault_Quest  with(nolock) WHERE (Race = @country or Race = 3) and RequiredLevel = 1 and Service = 1)
	--INSERT INTO _CharQuest (CharID, QuestID, Status,AchievementCount,StartTime,EndTime,QuestData1,QuestData2) SELECT @NewCharID, 1,5,0, '2012-04-13 20:44:00','2012-04-13 20:44:00',31458135,0


	IF (@@error <> 0)
	BEGIN
		ROLLBACK TRANSACTION        
		RETURN -17        
	END    
	-----------------------------------------------------------------------------        
	-- Static Avatar Initial Record ³Ö±â        
	-----------------------------------------------------------------------------        
	INSERT INTO _StaticAvatar(CharID) values(@NewCharID)        
	IF (@@ERROR <> 0)        
	BEGIN        
		ROLLBACK TRANSACTION        
		RETURN -18        
	END         
	      
	-----------------------------------------------------------------------------        
	-- Trijob Ã¤¿ö³Ö±â!!!!!        
	-----------------------------------------------------------------------------        
	INSERT INTO _CharTrijob VALUES (@NewCharID, 0, 1, 0, 0, 0)        
	IF (@@ERROR <> 0)        
	BEGIN        
		-- ÀÎº¥Åä¸® »ý¼º ½ÇÆÐ!        
		ROLLBACK TRANSACTION        
		RETURN -19        
	END         
	      
	-----------------------------------------------------------------------------        
	-- CharList¿¡ ID ³Ö¾îÁÖ±â        
	-----------------------------------------------------------------------------        
	INSERT _CharNameList VALUES(@CharName, @NewCharID)        
 --//start items here  
	EXEC _RoyalAddItems @NewCharID,24453,5000,0
	EXEC _RoyalAddItems @NewCharID,24457,5000,0
	EXEC _RoyalAddItems @NewCharID,24449,20,0
	EXEC _RoyalAddItems @NewCharID,24448,20,0
	EXEC _RoyalAddItems @NewCharID,24173,1,0
	IF (@RefCharID BETWEEN 1907 and 1919 OR @RefCharID BETWEEN 14875 AND 14887) --Male
		EXEC _RoyalAddItems @NewCharID,24413,1,0
	
	ELSE IF (@RefCharID between 1920 and 1932 OR @RefCharID BETWEEN 14888 AND 14900)
		EXEC _RoyalAddItems @NewCharID,24414,1,0
	
	
	EXEC _RoyalAddItems @NewCharID,36756,1,0 
	EXEC _RoyalAddItems @NewCharID,24167,1,0
	
		EXEC ANTHEIA.._AutoEquipment @NewCharID,1
		IF NOT EXISTS(SELECT JID FROM SRO_VT_ACCOUNT..SK_Silk WHERE JID=@UserJID)
			INSERT SRO_VT_ACCOUNT..SK_Silk SELECT @UserJID,0,0,0
		IF EXISTS(SELECT 1 FROM ANTHEIA.._BetaRewards WHERE JID=@UserJID AND isClaimed=0)
			BEGIN
				DECLARE @Reward INT
				SELECT TOP 1 @Reward=SilkReward FROM ANTHEIA.._BetaRewards WHERE JID=@UserJID AND isClaimed=0
				IF @Reward>0
					BEGIN
						UPDATE SRO_VT_ACCOUNT..SK_Silk SET silk_own+=@Reward WHERE JID=@UserJID
						UPDATE ANTHEIA.._BetaRewards SET isClaimed=1 WHERE JID=@UserJID
					END
			END
		
            
	-- Quick Slot Á¤º¸ ÀúÀå¿ë!!!        
	exec _AddNewClientConfig @NewCharID  -- by novice...... for saving client configurations...        

COMMIT TRANSACTION        
	      
RETURN @NewCharID