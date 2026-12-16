using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// 방 목록 로비(Oc2RoomListPanel)의 레이아웃 수치와 색상 상수.
    /// 모든 값은 기존 화면(ref/Oc2FrontMenu.cs, ref/Oc2UiFactory.cs,
    /// ref/Oc2Palette.cs, ref/Oc2OnlineKitchenPanel.cs)의 측정값을 그대로
    /// 옮긴 것이며, 새 화면에서만 필요한 값은 그 출처가 신규임을 주석에 밝힌다.
    /// 문자열은 두지 않는다. 표시 문자열은 Oc2RoomListPanel에서 Oc2Loc.T로 감싼다.
    /// </summary>
    public static class Oc2RoomListStyle
    {
        // ------------------------------------------------------------------
        // 기준 해상도와 바깥 여백
        // 기존과 동일: Oc2UiFactory.EnsureOverlayCanvas가 1920x1080,
        // MatchWidthOrHeight 0.5로 설정한다.
        // ------------------------------------------------------------------
        public const float ReferenceWidth = 1920f;
        public const float ReferenceHeight = 1080f;

        // 기존과 동일: 왼쪽 패널 x=72, 오른쪽 패널 우측 여백도 72로 맞춘다.
        public const float OuterMargin = 72f;

        // ------------------------------------------------------------------
        // 왼쪽 액션 패널 (기존 프론트 메뉴 껍데기와 동일)
        // ------------------------------------------------------------------
        public const float LeftPanelWidth = 584f;
        public const float LeftPanelHeight = 732f;
        public const float LeftPanelX = 72f;

        // 벨 마스트헤드: 패널 상단 offsetMin (11,-143), offsetMax (-11,-11).
        public const float MastheadOffsetMinX = 11f;
        public const float MastheadOffsetMaxX = -11f;
        public const float MastheadOffsetMinY = -143f;
        public const float MastheadOffsetMaxY = -11f;

        // 제목: top 43, height 67, inset 35, 오른쪽 추가 여백 106.
        public const float TitleTop = 43f;
        public const float TitleHeight = 67f;
        public const float TitleInset = 35f;
        public const float TitleRightExtraMargin = 106f;
        public const float TitleFontSize = 51f;
        public const float TitleFontMin = 23f;
        public const float TitleFontMax = 48f;

        // 제목 밑 금색 규칙선: 160x3, 위치 (116,-117).
        public const float RuleWidth = 160f;
        public const float RuleHeight = 3f;
        public const float RuleX = 116f;
        public const float RuleY = -117f;

        // 행 컨테이너: top 157, height 453, 좌우 inset 26, spacing 9.
        public const float RowsTop = 157f;
        public const float RowsHeight = 493f;
        public const float RowsInset = 26f;
        public const float RowsSpacing = 9f;

        // 행 버튼: 468x60, 라벨 30pt, 아이콘 39px를 x=39에 둔다.
        // 라벨은 아이콘 뒤에서 시작해 offsetMin x=72, offsetMax x=-18이다.
        public const float ActionRowWidth = 468f;
        public const float ActionRowHeight = 60f;
        public const float ActionFontSize = 30f;
        public const int IconSheetColumns = 12;
        public const float ActionIconSize = 39f;
        public const float ActionIconX = 39f;
        public const float ActionLabelLeftInset = 72f;
        public const float ActionLabelRightInset = 18f;

        // 상태 라벨: 23pt. 기존 AddStatus가 preferredHeight 72를 준다.
        public const float StatusFontSize = 23f;
        public const float StatusPreferredHeight = 72f;

        // 하단 조작 안내: 18pt, top 624, height 36, inset 39.
        public const float PromptFontSize = 18f;
        public const float PromptTop = 664f;
        public const float PromptHeight = 36f;
        public const float PromptInset = 39f;

        // ------------------------------------------------------------------
        // 오른쪽 방 목록 패널 (신규 화면, 여백 규칙만 기존 측정값에서 빌린다)
        // 왼쪽 패널과 같은 높이 692, 세로 중앙. x=688부터 1848까지이며
        // 688 = 72 + 584 + 32 (왼쪽 패널 우측 끝 + 패널 사이 간격 32),
        // 1848 = 1920 - 72 (바깥 여백 규칙 유지).
        // ------------------------------------------------------------------
        public const float ListPanelGapFromLeft = 32f;
        public const float ListPanelX = 688f;
        public const float ListPanelWidth = 1160f;
        public const float ListPanelHeight = 692f;
        public const float ListPanelRightX = 1848f;

        // 목록 패널 내부 좌우 inset. 기존 행 컨테이너 inset 26과 같은 결이되
        // 목록 패널 전용 값으로 신규 정의한다.
        public const float PanelInset = 24f;

        // 컬럼 헤더: 상단 inset 24, 높이 40, 20pt. 헤더 아래 간격 8은 신규.
        public const float HeaderTopInset = 24f;
        public const float HeaderHeight = 40f;
        public const float HeaderFontSize = 20f;
        public const float HeaderBottomGap = 8f;

        // 스크롤 뷰포트: 위 = 24(헤더 위치) + 40(헤더 높이) + 8(간격) = 72.
        // 아래 = 24(참가 버튼 아래 여백) + 60(버튼 높이) + 12(간격) = 96.
        // 높이는 692 - 72 - 96 = 524. 선택 행 가시 판정에 쓴다.
        public const float ViewportTopInset = 72f;
        public const float ViewportBottomInset = 96f;
        public const float ViewportHeight = 524f;

        // 참가 버튼: 목록 너비(1160 - 24*2 = 1112)에 맞추고 높이는 기존 행과
        // 같은 60으로 패널 하단에 고정한다(신규 배치, 크기는 기존 행 기준).
        public const float JoinWidth = 1112f;
        public const float JoinHeight = 60f;
        public const float JoinFontSize = 30f;
        public const float JoinBottomInset = 24f;
        public const float JoinViewportGap = 12f;

        // 스크롤 목록 내용 너비: 1112 - 24*2 = 1064.
        public const float RoomRowWidth = 1064f;

        // ------------------------------------------------------------------
        // 방 행 (신규)
        // 높이는 기존 행 60보다 4 큰 64로 한다. 행이 곧 버튼이다.
        // ------------------------------------------------------------------
        public const float RoomRowHeight = 64f;
        public const float RoomRowSpacing = 8f;
        public const int MaxVisibleRooms = 25;

        public const float RoomNameFontSize = 26f;
        public const float PlayersFontSize = 22f;
        public const float HostFontSize = 20f;
        public const float StageFontSize = 20f;
        public const float EmptyFontSize = 23f;

        // 컬럼: 인원 90(가운데), 호스트 220, 스테이지 260, 사이 간격 16.
        // 이름은 남은 너비를 전부 쓴다:
        // 1064 - 20(좌측 여유) - 56(우측 화살표 여유) - 16*3 - 90 - 220 - 260 = 370.
        public const float ColumnGap = 16f;
        public const float ColumnPlayersWidth = 90f;
        public const float ColumnHostWidth = 220f;
        public const float ColumnStageWidth = 260f;
        public const float RowTextLeftInset = 20f;
        public const float RowTextRightInset = 56f;
        public const float ColumnNameWidth = 370f;

        // 포커스 마커 (기존 Oc2FrontMenu.Register와 동일 치수):
        // 금색 바 5x32를 왼쪽 x=7에, 오른쪽 화살표는 시트 10번 칸 27px를
        // 28px 판 위에 올려 오른쪽 끝에서 28 안쪽에 둔다.
        public const float FocusBarWidth = 5f;
        public const float FocusBarHeight = 32f;
        public const float FocusBarX = 7f;
        public const float FocusArrowContainerSize = 28f;
        public const float FocusArrowSize = 27f;
        public const float FocusArrowX = -28f;
        public const int FocusArrowCell = 10;

        // 스크롤바 없이 마우스 휠로 굴리는 ScrollRect의 감도 (신규).
        public const float ScrollSensitivity = 24f;

        // ------------------------------------------------------------------
        // 색상. 기존 패널·행 색은 Oc2FrontMenu의 지역 상수를 그대로 옮긴다.
        // 나머지는 Oc2Palette 상수를 재노출한다.
        // ------------------------------------------------------------------
        public static readonly Color PanelColor = Oc2Palette.Hex("#173b3d", 0.97f);
        public static readonly Color RowColor = Oc2Palette.Hex("#2C5554");
        public static readonly Color FocusColor = Oc2Palette.Hex("#F4DBA8");
        public static readonly Color ScrimColor = new Color(0.04f, 0.08f, 0.13f, 0.23f);
        public static readonly Color ListPanelColor = Oc2Palette.HudPanelNavy;
        public static readonly Color AccentGold = Oc2Palette.AccentGold;
        public static readonly Color HudTextLight = Oc2Palette.HudTextLight;
        public static readonly Color HudTextMuted = Oc2Palette.HudTextMuted;
        public static readonly Color HudTextEspresso = Oc2Palette.HudTextEspresso;
        public static readonly Color HudParchment = Oc2Palette.HudParchment;
        public static readonly Color HudParchmentBorder = Oc2Palette.HudParchmentBorder;
        public static readonly Color StatusEmerald = Oc2Palette.StatusEmerald;
        public static readonly Color StatusAmber = Oc2Palette.StatusAmber;
        public static readonly Color StatusDanger = Oc2Palette.StatusDanger;

        // 기존 포커스 행 아이콘 색 (Oc2FrontMenu.SetFocus의 16진수 리터럴).
        public static readonly Color IconColorNormal = Oc2Palette.Hex("#E5C38C");
        public static readonly Color IconColorFocus = Oc2Palette.Hex("#66472F");
    }
}
