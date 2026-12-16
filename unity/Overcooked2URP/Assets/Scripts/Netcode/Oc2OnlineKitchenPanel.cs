using System;
using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

namespace Overcooked
{
    internal sealed class Oc2OnlineKitchenPanel
    {
        private readonly Oc2FrontMenu _menu;
        private readonly Oc2RoomListPanel _listPanel;
        private readonly TextMeshProUGUI _roomStatus;
        private readonly Button _copy;
        private readonly TextMeshProUGUI _copyText;
        private readonly Button _previous;
        private readonly Button _next;
        private readonly Button _ready;
        private readonly Button _backButton;
        private readonly TextMeshProUGUI _backText;
        private readonly RawImage _portrait;
        private readonly RectTransform _portraitFrame;
        private readonly RectTransform _gamePanel;
        private readonly TextMeshProUGUI _gameStatus;
        private readonly Button _leave;
        private readonly Action _back;

        private bool _choosingChef;
        private bool _gamePanelOnMap = true;
        private int _roster = -1;
        private string _status;
        private string _code;
        private int _lastRoomsVersion = -1;
        private bool _lastRoomsLoading;
        private string _lastRoomsStatus = string.Empty;

        public Oc2OnlineKitchenPanel(Transform parent, Action<string> host, Action<string> joinById,
            Action<string> joinByCode, Action copy, Action<int> changeRoster, Action ready, Action back, Action refreshRooms)
        {
            _back = back;
            var catalog = Oc2AssetCatalog.LoadDefault();
            _menu = new Oc2FrontMenu("OnlinePlayMenu", parent, catalog, Oc2Loc.T("온라인 2인"));
            _roomStatus = _menu.AddStatus("RoomStatus", string.Empty);
            _copy = _menu.AddAction("CopyJoinCode", string.Empty, copy);
            _copyText = _copy.GetComponentInChildren<TextMeshProUGUI>();
            _previous = _menu.AddAction("PreviousChef", Oc2Loc.T("이전 캐릭터"), () => changeRoster(-1));
            _next = _menu.AddAction("NextChef", Oc2Loc.T("다음 캐릭터"), () => changeRoster(1));
            _ready = _menu.AddAction("Ready", Oc2Loc.T("준비 완료"), ready);
            _backButton = _menu.AddAction("Back", Oc2Loc.T("뒤로 가기"), back);
            _backText = _backButton.GetComponentInChildren<TextMeshProUGUI>();

            _listPanel = new Oc2RoomListPanel(parent,
                () => host(_listPanel.RoomName), refreshRooms, joinById, back, joinByCode);

            var center = new Vector2(0.72f, 0.5f);
            _portraitFrame = Oc2UiFactory.CreatePanel("OnlineChefPortrait", _menu.Root.transform, catalog,
                Oc2Palette.HudPanelNavy, new Vector2(362f, 362f), center, center, Vector2.zero);
            _portraitFrame.GetComponent<Image>().raycastTarget = false;
            var picture = new GameObject("ChefModel", typeof(RectTransform), typeof(RawImage));
            picture.transform.SetParent(_portraitFrame, false);
            var pictureRect = (RectTransform)picture.transform;
            pictureRect.anchorMin = Vector2.zero;
            pictureRect.anchorMax = Vector2.one;
            pictureRect.offsetMin = new Vector2(8f, 8f);
            pictureRect.offsetMax = new Vector2(-8f, -8f);
            _portrait = picture.GetComponent<RawImage>();
            _portrait.uvRect = new Rect(0f, 0f, 0.5f, 1f);
            _portrait.raycastTarget = false;

            _gamePanel = Oc2UiFactory.CreatePanel("OnlineGameStatus", parent, catalog,
                Oc2Palette.HudPanelNavy, new Vector2(480f, 124f), Vector2.one, Vector2.one, new Vector2(-28f, -24f));
            _gamePanel.pivot = Vector2.one;
            _gamePanel.GetComponent<Image>().raycastTarget = false;
            _gameStatus = Oc2UiFactory.CreateText("CurrentStatus", _gamePanel, catalog,
                string.Empty, 21f, Oc2Palette.HudTextLight, TextAlignmentOptions.TopLeft, false);
            _gameStatus.textWrappingMode = TextWrappingModes.Normal;
            _gameStatus.raycastTarget = false;
            _gameStatus.rectTransform.offsetMin = new Vector2(16f, 46f);
            _gameStatus.rectTransform.offsetMax = new Vector2(-16f, -13f);
            Vector2 bottomRight = new Vector2(1f, 0f);
            _leave = Oc2UiFactory.CreateButton("LeaveRoom", _gamePanel, catalog, Oc2Loc.T("방 나가기"), 20f,
                Oc2Palette.HudPanelSlate, Oc2Palette.HudTextLight, new Vector2(150f, 34f),
                bottomRight, new Vector2(-90f, 25f), () => back());
            _gamePanel.gameObject.SetActive(false);
        }

        public void Refresh(bool menuVisible, bool inGame, bool onMap, bool choosingChef, bool working, bool ready,
            string status, string code, int roster, RenderTexture portrait,
            IReadOnlyList<Oc2RoomListEntry> rooms, bool roomsLoading, string roomsStatus, int roomsVersion)
        {
            _gamePanel.gameObject.SetActive(inGame);
            if (inGame && onMap != _gamePanelOnMap)
            {
                _gamePanelOnMap = onMap;
                Vector2 anchor = new Vector2(1f, onMap ? 1f : 0f);
                _gamePanel.anchorMin = _gamePanel.anchorMax = _gamePanel.pivot = anchor;
                _gamePanel.anchoredPosition = new Vector2(-28f, onMap ? -24f : 70f);
                _gamePanel.sizeDelta = onMap ? new Vector2(480f, 124f) : new Vector2(258f, 86f);
            }
            _leave.gameObject.SetActive(inGame && !working);
            if (inGame && _gameStatus.text != status) _gameStatus.text = status;
            if (!menuVisible)
            {
                _menu.SetVisible(false);
                _listPanel.SetVisible(false);
                return;
            }

            if (!choosingChef)
            {
                _menu.SetVisible(false);
                _listPanel.SetVisible(true);
                if (_lastRoomsLoading != roomsLoading)
                {
                    _lastRoomsLoading = roomsLoading;
                    _listPanel.SetLoading(roomsLoading);
                }
                if (_lastRoomsVersion != roomsVersion)
                {
                    _lastRoomsVersion = roomsVersion;
                    _listPanel.SetRooms(rooms);
                }
                if (_lastRoomsStatus != roomsStatus)
                {
                    _lastRoomsStatus = roomsStatus;
                    _listPanel.SetStatus(roomsStatus);
                }
                _choosingChef = choosingChef;
                return;
            }

            _listPanel.SetVisible(false);
            bool newSelectionScreen = choosingChef && !_choosingChef;
            if (_code != code)
            {
                _code = code;
                _copyText.text = string.IsNullOrEmpty(code) ? string.Empty : Oc2Loc.T("방 코드 {0} · 복사", code);
            }
            if (_status != status || _roster != roster || choosingChef != _choosingChef)
            {
                _status = status;
                _roster = roster;
                string rosterName = roster >= 0 && roster < Oc2GameSession.ChefRosterNamesKo.Length ? Oc2GameSession.ChefRosterNamesKo[roster] : null;
                _roomStatus.text = choosingChef && rosterName != null ? Oc2Loc.T("내 캐릭터 · {0}\n{1}", rosterName, status) : status;
            }
            _choosingChef = choosingChef;

            Show(_copy, choosingChef && !string.IsNullOrEmpty(code));
            Show(_previous, choosingChef && !ready);
            Show(_next, choosingChef && !ready);
            Show(_ready, choosingChef && !ready);
            Show(_backButton, !working);
            _backText.text = choosingChef ? Oc2Loc.T("방 나가기") : Oc2Loc.T("뒤로 가기");

            _portraitFrame.gameObject.SetActive(choosingChef && portrait != null);
            _portrait.texture = portrait;
            if (!_menu.Visible) _menu.SetVisible(true, _next);
            else if (newSelectionScreen) _menu.RefreshFocus(_next);
            else _menu.RefreshFocus();
        }

        public void HandleInput()
        {
            if (_listPanel.Visible) _listPanel.HandleInput(_back);
            else _menu.HandleInput(_back);
        }

        private static void Show(Selectable item, bool visible)
        {
            if (item.gameObject.activeSelf != visible) item.gameObject.SetActive(visible);
        }
    }
}
